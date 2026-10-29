import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import { requireAdmin, type AdminChecker } from "../_shared/admin-auth.ts";
import { type JwtVerifier } from "../_shared/auth.ts";
import { errorResponse, internalErrorResponse, preflightResponse, successResponse, HttpError } from "../_shared/http.ts";
import { createSupabaseJwtVerifier } from "../_shared/supabase-auth.ts";

export type AuditQuery = { paymentId?: string; caseId?: string; limit: number };
export type AdminAuditEvent = {
  id: string;
  kind: "payment_status" | "payment_refund" | "case_resolution" | "case_audit";
  paymentId: string | null;
  caseId: string | null;
  resolutionId: string | null;
  fromStatus: string | null;
  toStatus: string | null;
  status: string | null;
  amountClp: number | null;
  reason: string | null;
  externalEventId: string | null;
  eventType: string | null;
  createdAt: string;
};
type Dependencies = { verifyJwt: JwtVerifier; isAdmin: AdminChecker; read: (query: AuditQuery) => Promise<AdminAuditEvent[]> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseQuery(body: unknown): AuditQuery {
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const paymentId = input.paymentId;
  const caseId = input.caseId;
  const limit = input.limit ?? 100;
  if ((paymentId !== undefined && (typeof paymentId !== "string" || !UUID.test(paymentId))) || (caseId !== undefined && (typeof caseId !== "string" || !UUID.test(caseId))) || (paymentId === undefined && caseId === undefined) || typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new HttpError(400, "INVALID_INPUT", "Indica un pago o incidencia y un límite válido.");
  }
  return { paymentId: paymentId as string | undefined, caseId: caseId as string | undefined, limit: limit as number };
}

export function createAdminPaymentAuditHandler(deps: Dependencies) {
  return async (request: Request): Promise<Response> => {
    const correlationId = crypto.randomUUID();
    if (request.method === "OPTIONS") return preflightResponse(correlationId);
    if (request.method !== "POST") return errorResponse(new HttpError(405, "INVALID_METHOD", "Método no permitido."), correlationId);
    try {
      await requireAdmin(request, deps.verifyJwt, deps.isAdmin);
      let body: unknown;
      try { body = await request.json(); } catch { throw new HttpError(400, "INVALID_INPUT", "Cuerpo inválido."); }
      return successResponse({ items: await deps.read(parseQuery(body)) }, correlationId);
    } catch (error) {
      if (error instanceof HttpError) return errorResponse(error, correlationId);
      return internalErrorResponse(correlationId);
    }
  };
}

function mapPaymentEvent(row: Record<string, unknown>): AdminAuditEvent {
  return { id: row.id as string, kind: "payment_status", paymentId: row.payment_id as string, caseId: null, resolutionId: null, fromStatus: row.from_status as string | null, toStatus: row.to_status as string, status: null, amountClp: null, reason: null, externalEventId: row.external_event_id as string, eventType: null, createdAt: row.created_at as string };
}
export function mapRefund(row: Record<string, unknown>): AdminAuditEvent {
  return { id: row.id as string, kind: "payment_refund", paymentId: row.payment_id as string, caseId: null, resolutionId: null, fromStatus: null, toStatus: null, status: row.status as string, amountClp: Number(row.amount_clp), reason: row.reason as string, externalEventId: null, eventType: null, createdAt: row.created_at as string };
}
export function mapResolution(row: Record<string, unknown>): AdminAuditEvent {
  return { id: row.id as string, kind: "case_resolution", paymentId: null, caseId: row.case_id as string, resolutionId: row.id as string, fromStatus: null, toStatus: row.expected_case_status as string, status: row.financial_status as string | null, amountClp: null, reason: row.reason as string, externalEventId: null, eventType: row.resolution_code as string, createdAt: row.created_at as string };
}
function mapCaseAudit(row: Record<string, unknown>): AdminAuditEvent {
  return { id: row.id as string, kind: "case_audit", paymentId: null, caseId: row.case_id as string, resolutionId: row.resolution_id as string, fromStatus: null, toStatus: null, status: null, amountClp: null, reason: null, externalEventId: null, eventType: row.event_type as string, createdAt: row.created_at as string };
}

export function createSupabasePaymentAuditReader(client: SupabaseClient) {
  return async (query: AuditQuery): Promise<AdminAuditEvent[]> => {
    const events: AdminAuditEvent[] = [];
    if (query.paymentId) {
      const [status, refunds] = await Promise.all([
        client.from("payment_audit_events").select("id, payment_id, from_status, to_status, external_event_id, created_at").eq("payment_id", query.paymentId).order("created_at", { ascending: false }).limit(query.limit),
        client.from("payment_refunds").select("id, payment_id, amount_clp, reason, status, created_at").eq("payment_id", query.paymentId).order("created_at", { ascending: false }).limit(query.limit),
      ]);
      if (status.error) throw status.error;
      if (refunds.error) throw refunds.error;
      const refundRows = refunds.data ?? [];
      events.push(...(status.data ?? []).map((row) => mapPaymentEvent(row as Record<string, unknown>)), ...refundRows.map((row) => mapRefund(row as Record<string, unknown>)));
      const refundIds = refundRows.map((row) => row.id as string);
      if (refundIds.length > 0) {
        const resolutions = await client.from("support_case_resolutions").select("id, case_id, expected_case_status, financial_status, reason, resolution_code, created_at").in("financial_operation_id", refundIds).order("created_at", { ascending: false }).limit(query.limit);
        if (resolutions.error) throw resolutions.error;
        const resolutionRows = resolutions.data ?? [];
        events.push(...resolutionRows.map((row) => mapResolution(row as Record<string, unknown>)));
        const caseIds = [...new Set(resolutionRows.map((row) => row.case_id as string))];
        if (caseIds.length > 0) {
          const audits = await client.from("support_case_audit_events").select("id, case_id, resolution_id, event_type, created_at").in("case_id", caseIds).order("created_at", { ascending: false }).limit(query.limit);
          if (audits.error) throw audits.error;
          events.push(...(audits.data ?? []).map((row) => mapCaseAudit(row as Record<string, unknown>)));
        }
      }
    }
    if (query.caseId) {
      const [resolutions, audits] = await Promise.all([
        client.from("support_case_resolutions").select("id, case_id, expected_case_status, financial_status, financial_operation_id, reason, resolution_code, created_at").eq("case_id", query.caseId).order("created_at", { ascending: false }).limit(query.limit),
        client.from("support_case_audit_events").select("id, case_id, resolution_id, event_type, created_at").eq("case_id", query.caseId).order("created_at", { ascending: false }).limit(query.limit),
      ]);
      if (resolutions.error) throw resolutions.error;
      if (audits.error) throw audits.error;
      const resolutionRows = resolutions.data ?? [];
      events.push(...resolutionRows.map((row) => mapResolution(row as Record<string, unknown>)), ...(audits.data ?? []).map((row) => mapCaseAudit(row as Record<string, unknown>)));
      const refundIds = resolutionRows.map((row) => row.financial_operation_id as string | null).filter((id): id is string => !!id);
      if (refundIds.length > 0) {
        const refunds = await client.from("payment_refunds").select("id, payment_id, amount_clp, reason, status, created_at").in("id", refundIds).order("created_at", { ascending: false }).limit(query.limit);
        if (refunds.error) throw refunds.error;
        events.push(...(refunds.data ?? []).map((row) => mapRefund(row as Record<string, unknown>)));
      }
    }
    return events.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)).slice(0, query.limit);
  };
}

async function isAdmin(client: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await client.from("profiles").select("is_admin").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data?.is_admin === true;
}

if (import.meta.main) {
  const client = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
  Deno.serve(createAdminPaymentAuditHandler({ verifyJwt: createSupabaseJwtVerifier(), isAdmin: (userId) => isAdmin(client, userId), read: createSupabasePaymentAuditReader(client) }));
}
