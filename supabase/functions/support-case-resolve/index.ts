import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import { requireIdempotencyKey } from "../_shared/idempotency.ts";

export type ResolutionCode = "no_action" | "warning" | "reschedule" | "cancel_booking" | "partial_refund" | "full_refund" | "release_payout" | "keep_payout_hold" | "manual_escalation" | "preventive_block";
export type SupportCaseResolveInput = {
  caseId: string;
  resolutionCode: ResolutionCode;
  reason: string;
  expectedCaseStatus: "resolved" | "closed" | "under_review" | "open";
  amountClp?: number;
  actorId: string;
  idempotencyKey: string;
};
export type SupportCaseResolveResult = {
  caseId: string;
  status: string;
  resolutionId: string;
  financialOperationId: string | null;
  financialStatus: string | null;
};
type Dependencies = {
  verifyActor?: (request: Request) => Promise<string | null>;
  command?: (input: SupportCaseResolveInput) => Promise<SupportCaseResolveResult>;
};
type RpcClient = Pick<SupabaseClient, "rpc">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CORS = { "Access-Control-Allow-Headers": "authorization, content-type, idempotency-key", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
const RESOLUTIONS = new Set<ResolutionCode>(["no_action", "warning", "reschedule", "cancel_booking", "partial_refund", "full_refund", "release_payout", "keep_payout_hold", "manual_escalation", "preventive_block"]);
const STATUSES = new Set(["resolved", "closed", "under_review", "open"]);

function reply(body: unknown, status: number) { return new Response(JSON.stringify(body), { status, headers: CORS }); }
function errorMessage(error: unknown) { return error instanceof Error ? error.message : typeof error === "object" && error !== null && "message" in error ? String(error.message) : String(error); }
function parseBody(body: unknown, idempotencyKey: string): Omit<SupportCaseResolveInput, "actorId"> {
  if (!body || typeof body !== "object") throw new Error("INVALID_INPUT");
  const input = body as Record<string, unknown>;
  if (typeof input.caseId !== "string" || !UUID.test(input.caseId) || typeof input.resolutionCode !== "string" || !RESOLUTIONS.has(input.resolutionCode as ResolutionCode) || typeof input.reason !== "string" || !input.reason.trim() || typeof input.expectedCaseStatus !== "string" || !STATUSES.has(input.expectedCaseStatus)) throw new Error("INVALID_INPUT");
  if (input.actorId !== undefined || input.userId !== undefined) throw new Error("INVALID_INPUT");
  if (input.amountClp !== undefined && (typeof input.amountClp !== "number" || !Number.isSafeInteger(input.amountClp) || input.amountClp <= 0)) throw new Error("INVALID_INPUT");
  return { caseId: input.caseId, resolutionCode: input.resolutionCode as ResolutionCode, reason: input.reason.trim(), expectedCaseStatus: input.expectedCaseStatus as SupportCaseResolveInput["expectedCaseStatus"], ...(input.amountClp === undefined ? {} : { amountClp: input.amountClp }), idempotencyKey };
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

function adminClient() { return createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""); }
export async function runSupportCaseResolve(input: SupportCaseResolveInput, client: RpcClient = adminClient()): Promise<SupportCaseResolveResult> {
  const { data, error } = await client.rpc("resolve_support_case", {
    p_case_id: input.caseId, p_actor_id: input.actorId, p_resolution_code: input.resolutionCode,
    p_reason: input.reason, p_expected_case_status: input.expectedCaseStatus, p_amount_clp: input.amountClp ?? null,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("CASE_RESOLUTION_FAILED");
  return { caseId: row.case_id, status: row.status, resolutionId: row.resolution_id, financialOperationId: row.financial_operation_id ?? null, financialStatus: row.financial_status ?? null };
}

export function createSupportCaseResolveHandler(dependencies: Dependencies = {}) {
  const authenticate = dependencies.verifyActor ?? verifyActor;
  const command = dependencies.command ?? runSupportCaseResolve;
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.method !== "POST") return reply({ ok: false, error: { code: "INVALID_METHOD" } }, 405);
    let input: Omit<SupportCaseResolveInput, "actorId">;
    try { input = parseBody(await request.json(), requireIdempotencyKey(request)); } catch { return reply({ ok: false, error: { code: "INVALID_INPUT" } }, 400); }
    const actorId = await authenticate(request);
    if (!actorId) return reply({ ok: false, error: { code: "UNAUTHENTICATED" } }, 401);
    try {
      const data = await command({ ...input, actorId });
      return reply({ ok: true, data }, data.financialStatus && data.financialStatus !== "succeeded" ? 202 : 200);
    } catch (error) {
      const code = errorMessage(error);
      const status = code.includes("ADMIN_REQUIRED") || code.includes("FORBIDDEN") ? 403 : code.includes("NOT_FOUND") ? 404 : code.includes("IDEMPOTENCY") || code.includes("PENDING") || code.includes("FAILED") || code.includes("AMOUNT_MISMATCH") || code.includes("UNAVAILABLE") || code.includes("NOT_IMPLEMENTED") ? 409 : code.includes("INVALID") ? 400 : 500;
      return reply({ ok: false, error: { code, message: "No se pudo resolver la incidencia." } }, status);
    }
  };
}

if (import.meta.main) Deno.serve(createSupportCaseResolveHandler());
