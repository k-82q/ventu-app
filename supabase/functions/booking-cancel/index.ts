import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { requireIdempotencyKey } from "../_shared/idempotency.ts";
import { corsHeaders } from "../_shared/http.ts";
import { type CancellationPolicy, loadCancellationPolicy } from "./policy.ts";
import { requireActiveActor } from "../_shared/moderation.ts";

export type CancellationCommandInput = {
  bookingId: string;
  actorId: string;
  reason: string;
  idempotencyKey: string;
};

export type CancellationCommandResult = {
  bookingId: string;
  status: string;
  paymentStatus: string;
  refundId?: string;
  refundStatus?: "pending" | "processing" | "succeeded" | "failed" | "unknown";
  policyVersion?: string;
};

type Dependencies = {
  verifyActor?: (request: Request) => Promise<string | null>;
  cancel?: (
    input: CancellationCommandInput,
  ) => Promise<CancellationCommandResult>;
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDENTITY_FIELDS = [
  "actorId",
  "actor_id",
  "p_actor_id",
  "userId",
  "user_id",
  "role",
  "roles",
  "amountClp",
  "amount_clp",
  "refundAmountClp",
  "refund_amount_clp",
  "policy",
  "policyVersion",
  "policy_version",
];
const CORS = { ...corsHeaders, "Content-Type": "application/json" };

function response(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: CORS });
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

function parseBody(
  body: unknown,
  idempotencyKey: string | null,
): Omit<CancellationCommandInput, "actorId"> {
  if (!body || typeof body !== "object" || !idempotencyKey) {
    throw new Error("INVALID_INPUT");
  }
  const input = body as Record<string, unknown>;
  if (
    IDENTITY_FIELDS.some((field) => field in input) ||
    typeof input.bookingId !== "string" || !UUID.test(input.bookingId) ||
    typeof input.reason !== "string" || input.reason.trim().length < 1 ||
    input.reason.length > 500
  ) throw new Error("INVALID_INPUT");
  return {
    bookingId: input.bookingId,
    reason: input.reason.trim(),
    idempotencyKey,
  };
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

async function cancel(
  input: CancellationCommandInput,
): Promise<CancellationCommandResult> {
  await requireActiveActor(adminClient(), input.actorId);
  const policy: CancellationPolicy | null = loadCancellationPolicy();
  if (!policy) throw new Error("POLICY_NOT_CONFIGURED");
  const { data, error } = await adminClient().rpc(
    "create_booking_cancellation",
    {
      p_booking_id: input.bookingId,
      p_actor_id: input.actorId,
      p_reason: input.reason,
      p_idempotency_key: input.idempotencyKey,
      p_policy: policy,
    },
  );
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("CANCELLATION_FAILED");
  return {
    bookingId: String(row.booking_id),
    status: String(row.status),
    paymentStatus: String(row.payment_status),
    ...(row.refund_id ? { refundId: String(row.refund_id) } : {}),
    ...(row.refund_status ? { refundStatus: row.refund_status } : {}),
    ...(row.policy_version
      ? { policyVersion: String(row.policy_version) }
      : {}),
  };
}

function mapError(
  error: unknown,
): { status: number; code: string; message: string } {
  const message = errorMessage(error);
  if (message.includes("SUSPENDED_ACTOR")) return { status: 403, code: "SUSPENDED_ACTOR", message: "Tu cuenta está suspendida." };
  const mappings: Record<string, [number, string]> = {
    BOOKING_NOT_FOUND: [404, "BOOKING_NOT_FOUND"],
    BOOKING_FORBIDDEN: [403, "FORBIDDEN"],
    CANCELLATION_REQUIRES_SUPPORT: [409, "CANCELLATION_REQUIRES_SUPPORT"],
    BOOKING_ALREADY_CANCELLED: [409, "BOOKING_ALREADY_CANCELLED"],
    BOOKING_STATE_CONFLICT: [409, "BOOKING_STATE_CONFLICT"],
    CANCELLATION_WINDOW_NOT_ALLOWED: [409, "CANCELLATION_WINDOW_NOT_ALLOWED"],
    POLICY_NOT_CONFIGURED: [409, "POLICY_NOT_CONFIGURED"],
    POLICY_INVALID: [409, "POLICY_INVALID"],
    PAYMENT_NOT_REFUNDABLE: [409, "PAYMENT_NOT_REFUNDABLE"],
    REFUND_AMOUNT_EXCEEDS_AVAILABLE: [409, "REFUND_AMOUNT_EXCEEDS_AVAILABLE"],
    REFUND_RECONCILIATION_REQUIRED: [409, "REFUND_RECONCILIATION_REQUIRED"],
    LEDGER_STATE_CONFLICT: [409, "LEDGER_STATE_CONFLICT"],
    INVALID_INPUT: [400, "INVALID_INPUT"],
    CANCELLATION_IDEMPOTENCY_MISMATCH: [409, "IDEMPOTENCY_MISMATCH"],
  };
  const match = Object.keys(mappings).find((code) => message.includes(code));
  if (match) {
    const [status, code] = mappings[match];
    return {
      status,
      code,
      message: code === "FORBIDDEN"
        ? "No tienes permiso para esta reserva."
        : "La cancelación no puede completarse automáticamente.",
    };
  }
  return {
    status: 500,
    code: "CANCELLATION_FAILED",
    message: "No se pudo procesar la cancelación.",
  };
}

export function createBookingCancelHandler(dependencies: Dependencies = {}) {
  const authenticate = dependencies.verifyActor ?? verifyActor;
  const execute = dependencies.cancel ?? cancel;
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }
    if (request.method !== "POST") {
      return response({
        ok: false,
        error: { code: "INVALID_METHOD", message: "Método no permitido." },
      }, 400);
    }
    let parsed: Omit<CancellationCommandInput, "actorId">;
    try {
      parsed = parseBody(await request.json(), requireIdempotencyKey(request));
    } catch {
      return response({
        ok: false,
        error: { code: "INVALID_INPUT", message: "Payload inválido." },
      }, 400);
    }
    const actorId = await authenticate(request);
    if (!actorId) {
      return response({
        ok: false,
        error: { code: "UNAUTHENTICATED", message: "Debes iniciar sesión." },
      }, 401);
    }
    try {
      return response(
        { ok: true, data: await execute({ ...parsed, actorId }) },
        200,
      );
    } catch (error) {
      const mapped = mapError(error);
      return response({
        ok: false,
        error: { code: mapped.code, message: mapped.message },
      }, mapped.status);
    }
  };
}

if (import.meta.main) Deno.serve(createBookingCancelHandler());
