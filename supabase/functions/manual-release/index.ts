import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import { requireIdempotencyKey } from "../_shared/idempotency.ts";

export type ManualReleaseAction = "create" | "clear_hold" | "mark_paid";
export type ManualReleaseCommand = {
  action: ManualReleaseAction;
  bookingId?: string;
  caseId?: string;
  intentId?: string;
  transferReference?: string;
  actorId: string;
  idempotencyKey: string;
};
export type ManualReleaseResult = {
  action: ManualReleaseAction;
  status: string;
  intentId?: string | null;
  amountClp?: number | null;
};
type Dependencies = {
  verifyActor?: (request: Request) => Promise<string | null>;
  command?: (input: ManualReleaseCommand) => Promise<ManualReleaseResult>;
};
type RpcClient = Pick<SupabaseClient, "rpc">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CORS = { "Access-Control-Allow-Headers": "authorization, content-type, idempotency-key", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };

function reply(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: CORS });
}
function message(error: unknown) {
  return error instanceof Error ? error.message : typeof error === "object" && error !== null && "message" in error ? String(error.message) : String(error);
}
const PUBLIC_ERROR_CODES = new Set([
  "INVALID_INPUT", "PAYOUT_ADMIN_REQUIRED", "CASE_NOT_FOUND", "BOOKING_NOT_FOUND",
  "CONFIRMATION_REQUIRED", "PAYMENT_NOT_ELIGIBLE", "PAYOUT_HOLD_ACTIVE",
  "CASE_NOT_RESOLVED", "RELEASE_INTENT_NOT_FOUND", "RELEASE_INTENT_NOT_PENDING",
  "RELEASE_TRANSFER_REFERENCE_MISMATCH",
  "PAYOUT_IDEMPOTENCY_MISMATCH", "CASE_IDEMPOTENCY_MISMATCH",
]);
function publicError(error: unknown) {
  const internalCode = message(error);
  if (PUBLIC_ERROR_CODES.has(internalCode)) return internalCode;
  return "MANUAL_RELEASE_FAILED";
}
function parseBody(body: unknown, idempotencyKey: string): Omit<ManualReleaseCommand, "actorId"> {
  if (!body || typeof body !== "object") throw new Error("INVALID_INPUT");
  const input = body as Record<string, unknown>;
  if (input.actorId !== undefined || input.userId !== undefined) throw new Error("INVALID_INPUT");
  if (input.action === "create" && typeof input.bookingId === "string" && UUID.test(input.bookingId)) {
    return { action: "create", bookingId: input.bookingId, idempotencyKey };
  }
  if (input.action === "clear_hold" && typeof input.caseId === "string" && UUID.test(input.caseId)) {
    return { action: "clear_hold", caseId: input.caseId, idempotencyKey };
  }
  if (input.action === "mark_paid" && typeof input.intentId === "string" && UUID.test(input.intentId)
      && typeof input.transferReference === "string" && input.transferReference.trim()) {
    return { action: "mark_paid", intentId: input.intentId, transferReference: input.transferReference.trim(), idempotencyKey };
  }
  throw new Error("INVALID_INPUT");
}
function adminClient() {
  return createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
}
export async function runManualRelease(input: ManualReleaseCommand, client: RpcClient = adminClient()): Promise<ManualReleaseResult> {
  const rpc = input.action === "create" ? "create_manual_release_intent" : input.action === "clear_hold" ? "clear_payout_hold" : "mark_manual_release_paid";
  const args = input.action === "create"
    ? { p_booking_id: input.bookingId, p_actor_id: input.actorId, p_idempotency_key: input.idempotencyKey }
    : input.action === "clear_hold"
      ? { p_case_id: input.caseId, p_actor_id: input.actorId, p_idempotency_key: input.idempotencyKey }
      : { p_intent_id: input.intentId, p_actor_id: input.actorId, p_transfer_reference: input.transferReference, p_idempotency_key: input.idempotencyKey };
  const { data, error } = await client.rpc(rpc, args);
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("MANUAL_RELEASE_FAILED");
  return {
    action: input.action,
    status: row.status,
    ...(row.intent_id === undefined ? {} : { intentId: row.intent_id }),
    ...(row.amount_clp === undefined ? {} : { amountClp: row.amount_clp }),
  };
}
async function verifyActor(request: Request) {
  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return null;
  const token = authorization.slice(7).trim();
  if (!token) return null;
  const client = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_ANON_KEY") ?? "");
  const { data, error } = await client.auth.getUser(token);
  return error ? null : data.user?.id ?? null;
}
export function createManualReleaseHandler(dependencies: Dependencies = {}) {
  const authenticate = dependencies.verifyActor ?? verifyActor;
  const command = dependencies.command ?? runManualRelease;
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.method !== "POST") return reply({ ok: false, error: { code: "INVALID_METHOD" } }, 405);
    let input: Omit<ManualReleaseCommand, "actorId">;
    try {
      input = parseBody(await request.json(), requireIdempotencyKey(request));
    } catch {
      return reply({ ok: false, error: { code: "INVALID_INPUT" } }, 400);
    }
    const actorId = await authenticate(request);
    if (!actorId) return reply({ ok: false, error: { code: "UNAUTHENTICATED" } }, 401);
    try {
      const data = await command({ ...input, actorId });
      const status = data.status === "blocked_by_hold" ? 409 : data.status === "manual_pending" ? 202 : 200;
      return reply({ ok: true, data }, status);
    } catch (error) {
      const code = publicError(error);
      const status = code.includes("ADMIN_REQUIRED") || code.includes("FORBIDDEN") ? 403 : code.includes("NOT_FOUND") ? 404 : code.includes("HOLD") || code.includes("PENDING") || code.includes("MISMATCH") || code.includes("ELIGIBLE") || code.includes("NOT_RESOLVED") ? 409 : code.includes("INVALID") ? 400 : 500;
      return reply({ ok: false, error: { code, message: "No se pudo gestionar el desembolso manual." } }, status);
    }
  };
}
if (import.meta.main) Deno.serve(createManualReleaseHandler());

