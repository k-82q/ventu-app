// OBS-62: el proveedor pide confirmar el término de un servicio in_progress.
// Genera un código de 6 dígitos con CSPRNG, guarda su hash y una copia cifrada
// para la lectura autenticada del cliente; nunca lo envía al outbox.

import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { requireActiveActor } from "../_shared/moderation.ts";
import { generateSixDigitCode, sha256Hex } from "../confirmation-codes/crypto.ts";
import { encryptConfirmationCode } from "../confirmation-codes/secure-code.ts";

export type RequestConfirmationInput = {
  bookingId: string;
  actorId: string;
  code: string;
  codeHash: string;
  codeCiphertext: string;
  ttlMinutes: number;
  idempotencyKey: string;
};

type RequestConfirmationResult = {
  confirmationId: string;
  expiresAt: string;
};

type Dependencies = {
  verifyActor?: (request: Request) => Promise<string | null>;
  generateCode?: () => string;
  hash?: (input: string) => Promise<string>;
  encrypt?: (code: string) => Promise<string>;
  requestConfirmation?: (input: RequestConfirmationInput) => Promise<RequestConfirmationResult>;
};

const DEFAULT_TTL_MINUTES = 30;
const IDENTITY_FIELDS = [
  "actorId", "actor_id", "p_actor_id", "userId", "user_id",
  "providerId", "provider_id", "roles", "role", "code", "codeHash", "codeCiphertext",
];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, idempotency-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
};

function response(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function errorResponse(status: number, error: string): Response {
  return response({ error }, status);
}

function parseBookingId(body: unknown, idempotencyKey: string | null): string {
  if (!body || typeof body !== "object") throw new Error("invalid_input");
  const input = body as Record<string, unknown>;
  if (IDENTITY_FIELDS.some((field) => field in input)) throw new Error("invalid_input");
  if (typeof input.bookingId !== "string" || !UUID.test(input.bookingId)) throw new Error("invalid_input");
  if (!idempotencyKey?.trim()) throw new Error("invalid_idempotency_key");
  return input.bookingId;
}

function ttlMinutes(): number {
  const raw = Deno.env.get("CONFIRMATION_CODE_TTL_MINUTES");
  const parsed = raw ? Number.parseInt(raw, 10) : DEFAULT_TTL_MINUTES;
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 1440 ? parsed : DEFAULT_TTL_MINUTES;
}

async function verifyActor(request: Request): Promise<string | null> {
  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return null;
  const token = authorization.slice("Bearer ".length).trim();
  if (!token) return null;
  const client = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
  );
  const { data, error } = await client.auth.getUser(token);
  return error ? null : data.user?.id ?? null;
}

function rpcMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return String(error);
}

function mapRpcError(error: unknown): { status: number; error: string } {
  const message = rpcMessage(error);
  if (message.includes("SUSPENDED_ACTOR")) return { status: 403, error: "suspended_actor" };
  if (message.includes("BOOKING_NOT_FOUND")) return { status: 404, error: "not_found" };
  if (message.includes("BOOKING_FORBIDDEN")) return { status: 403, error: "forbidden" };
  if (message.includes("INVALID_BOOKING_STATE")) return { status: 409, error: "invalid_booking_state" };
  if (message.includes("CONFIRMATION_CLOSED")) return { status: 409, error: "confirmation_closed" };
  if (message.includes("CONFIRMATION_ACTIVE")) return { status: 409, error: "confirmation_active" };
  if (message.includes("CONFIRMATION_RENEWAL_COOLDOWN")) return { status: 429, error: "renewal_cooldown" };
  if (message.includes("CONFIRMATION_RENEWAL_LIMIT")) return { status: 429, error: "renewal_limit" };
  if (message.includes("REQUEST_IDEMPOTENCY_MISMATCH")) return { status: 409, error: "idempotency_mismatch" };
  return { status: 500, error: "request_failed" };
}

function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
}

async function requestConfirmation(input: RequestConfirmationInput): Promise<RequestConfirmationResult> {
  await requireActiveActor(adminClient(), input.actorId);
  const { data, error } = await adminClient().rpc("request_service_confirmation_secure", {
    p_booking_id: input.bookingId,
    p_actor_id: input.actorId,
    p_code_hash: input.codeHash,
    p_code_ciphertext: input.codeCiphertext,
    p_ttl_minutes: input.ttlMinutes,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("request_failed");
  return { confirmationId: row.id, expiresAt: row.expires_at };
}

export function createRequestCompletionHandler(dependencies: Dependencies = {}) {
  const authenticate = dependencies.verifyActor ?? verifyActor;
  const generateCode = dependencies.generateCode ?? generateSixDigitCode;
  const hash = dependencies.hash ?? sha256Hex;
  const encrypt = dependencies.encrypt ?? ((code: string) =>
    encryptConfirmationCode(code, Deno.env.get("CONFIRMATION_CODE_ENCRYPTION_KEY") ?? ""));
  const execute = dependencies.requestConfirmation ?? requestConfirmation;

  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    if (request.method !== "POST") return errorResponse(400, "invalid_method");

    let bookingId: string;
    try {
      bookingId = parseBookingId(await request.json(), request.headers.get("Idempotency-Key"));
    } catch (error) {
      return errorResponse(400, rpcMessage(error));
    }

    const actorId = await authenticate(request);
    if (!actorId) return errorResponse(401, "unauthenticated");

    const code = generateCode();
    const codeHash = await hash(code);
    let codeCiphertext: string;
    try {
      codeCiphertext = await encrypt(code);
    } catch {
      return errorResponse(503, "request_unavailable");
    }

    try {
      const result = await execute({
        bookingId,
        actorId,
        code,
        codeHash,
        codeCiphertext,
        ttlMinutes: ttlMinutes(),
        idempotencyKey: request.headers.get("Idempotency-Key") ?? "",
      });
      return response({ confirmationId: result.confirmationId, expiresAt: result.expiresAt }, 200);
    } catch (error) {
      const mapped = mapRpcError(error);
      return errorResponse(mapped.status, mapped.error);
    }
  };
}

if (import.meta.main) Deno.serve(createRequestCompletionHandler());
