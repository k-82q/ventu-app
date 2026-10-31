// OBS-67/69: sólo el proveedor confirma el código de término de servicio.
// La comparación es de tiempo constante (ver confirmation-codes/crypto.ts)
// y el error siempre es genérico: código incorrecto, expirado o agotado se
// ven iguales desde afuera. Solo el bloqueo por fuerza bruta (423) es
// distinguible, porque ahí ya no hay nada que adivinar.

import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { requireActiveActor } from "../_shared/moderation.ts";
import { sha256Hex, timingSafeEqualHex } from "../confirmation-codes/crypto.ts";

export type ConfirmInput = {
  bookingId: string;
  actorId: string;
  confirmationId: string | null;
  matched: boolean;
  idempotencyKey: string;
};

type PendingConfirmation = { id: string; codeHash: string };

export type ConfirmResult = { status: string; errorCode: string | null };

type Dependencies = {
  verifyActor?: (request: Request) => Promise<string | null>;
  hash?: (input: string) => Promise<string>;
  timingSafeEqual?: (a: string, b: string) => boolean;
  fetchPending?: (bookingId: string) => Promise<PendingConfirmation | null>;
  confirm?: (input: ConfirmInput) => Promise<ConfirmResult>;
};

const IDENTITY_FIELDS = [
  "actorId", "actor_id", "p_actor_id", "userId", "user_id",
  "providerId", "provider_id", "roles", "role", "confirmationId", "matched",
];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CODE = /^[0-9]{6}$/;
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

function parseInput(body: unknown, idempotencyKey: string | null): { bookingId: string; code: string } {
  if (!body || typeof body !== "object") throw new Error("invalid_input");
  const input = body as Record<string, unknown>;
  if (IDENTITY_FIELDS.some((field) => field in input)) throw new Error("invalid_input");
  if (typeof input.bookingId !== "string" || !UUID.test(input.bookingId)) throw new Error("invalid_input");
  if (typeof input.code !== "string" || !CODE.test(input.code)) throw new Error("invalid_input");
  if (!idempotencyKey?.trim()) throw new Error("invalid_idempotency_key");
  return { bookingId: input.bookingId, code: input.code };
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

function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
}

async function fetchPending(bookingId: string): Promise<PendingConfirmation | null> {
  const { data, error } = await adminClient()
    .from("service_confirmations")
    .select("id, code_hash")
    .eq("booking_id", bookingId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data ? { id: data.id, codeHash: data.code_hash } : null;
}

async function confirm(input: ConfirmInput): Promise<ConfirmResult> {
  await requireActiveActor(adminClient(), input.actorId);
  const { data, error } = await adminClient().rpc("confirm_service_completion", {
    p_booking_id: input.bookingId,
    p_actor_id: input.actorId,
    p_confirmation_id: input.confirmationId,
    p_matched: input.matched,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("confirmation_failed");
  return { status: row.status, errorCode: row.error_code };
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
  if (message.includes("BOOKING_STATE_CONFLICT")) return { status: 409, error: "booking_state_conflict" };
  if (message.includes("CONFIRMATION_IDEMPOTENCY_MISMATCH")) return { status: 409, error: "idempotency_mismatch" };
  return { status: 500, error: "confirmation_failed" };
}

// Los desenlaces de negocio (confirmado/inválido/bloqueado) llegan como datos
// de la RPC, no como excepción — así failed_attempts siempre queda commiteado.
function mapOutcome(result: ConfirmResult): { status: number; body: Record<string, string> } {
  if (result.status === "confirmed") return { status: 200, body: { status: "confirmed" } };
  if (result.errorCode === "CONFIRMATION_LOCKED") return { status: 423, body: { error: "locked" } };
  return { status: 400, body: { error: "invalid_code" } };
}

export function createConfirmCompletionHandler(dependencies: Dependencies = {}) {
  const authenticate = dependencies.verifyActor ?? verifyActor;
  const hash = dependencies.hash ?? sha256Hex;
  const compare = dependencies.timingSafeEqual ?? timingSafeEqualHex;
  const getPending = dependencies.fetchPending ?? fetchPending;
  const execute = dependencies.confirm ?? confirm;

  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    if (request.method !== "POST") return errorResponse(400, "invalid_method");

    let parsed: { bookingId: string; code: string };
    try {
      parsed = parseInput(await request.json(), request.headers.get("Idempotency-Key"));
    } catch (error) {
      return errorResponse(400, rpcMessage(error));
    }

    const actorId = await authenticate(request);
    if (!actorId) return errorResponse(401, "unauthenticated");

    const pending = await getPending(parsed.bookingId);
    const candidateHash = await hash(parsed.code);
    const matched = pending ? compare(candidateHash, pending.codeHash) : false;

    try {
      const result = await execute({
        bookingId: parsed.bookingId,
        actorId,
        confirmationId: pending?.id ?? null,
        matched,
        idempotencyKey: request.headers.get("Idempotency-Key") ?? "",
      });
      const mapped = mapOutcome(result);
      return response(mapped.body, mapped.status);
    } catch (error) {
      const mapped = mapRpcError(error);
      return errorResponse(mapped.status, mapped.error);
    }
  };
}

if (import.meta.main) Deno.serve(createConfirmCompletionHandler());
