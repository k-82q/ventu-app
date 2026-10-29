import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import { requireAdmin, type AdminChecker } from "../_shared/admin-auth.ts";
import { type JwtVerifier } from "../_shared/auth.ts";
import { errorResponse, internalErrorResponse, preflightResponse, successResponse, HttpError } from "../_shared/http.ts";
import { createSupabaseJwtVerifier } from "../_shared/supabase-auth.ts";

export type AdminCaseStatus = "open" | "awaiting_user" | "awaiting_provider" | "under_review" | "resolved" | "closed";
export type AdminCaseQuery = { status: AdminCaseStatus | "all"; page: number; pageSize: number };
export type AdminCase = { id: string; bookingId: string; openedBy: string; status: AdminCaseStatus; subject: string; createdAt: string };
export type AdminCaseMessage = { id: string; authorId: string; body: string; createdAt: string };
export type AdminCaseAttachment = { id: string; messageId: string | null; mime: string | null; size: number | null; createdAt: string };
export type AdminCasePage = { items: AdminCase[]; page: number; pageSize: number; total: number };
export type AdminCaseDetail = { item: AdminCase; messages: AdminCaseMessage[]; attachments: AdminCaseAttachment[] };

type Dependencies = {
  verifyJwt: JwtVerifier;
  isAdmin: AdminChecker;
  readPage: (query: AdminCaseQuery) => Promise<AdminCasePage>;
  readDetail: (caseId: string) => Promise<AdminCaseDetail>;
};

const STATUSES: AdminCaseStatus[] = ["open", "awaiting_user", "awaiting_provider", "under_review", "resolved", "closed"];
const CASE_FIELDS = "id, booking_id, opened_by, status, subject, created_at";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseQuery(body: unknown): AdminCaseQuery {
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const status = input.status ?? "all";
  const page = input.page ?? 1;
  const pageSize = input.pageSize ?? 50;
  if ((status !== "all" && (typeof status !== "string" || !STATUSES.includes(status as AdminCaseStatus))) || typeof page !== "number" || !Number.isInteger(page) || page < 1 || typeof pageSize !== "number" || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    throw new HttpError(400, "INVALID_INPUT", "Filtro o paginación inválidos.");
  }
  return { status: status as AdminCaseQuery["status"], page, pageSize };
}

export function parseDetailQuery(body: unknown): string {
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  if (typeof input.caseId !== "string" || !UUID.test(input.caseId)) throw new HttpError(400, "INVALID_INPUT", "Incidencia inválida.");
  return input.caseId;
}

function mapCase(row: Record<string, unknown>): AdminCase {
  return { id: row.id as string, bookingId: row.booking_id as string, openedBy: row.opened_by as string, status: row.status as AdminCaseStatus, subject: row.subject as string, createdAt: row.created_at as string };
}

function mapMessage(row: Record<string, unknown>): AdminCaseMessage {
  return { id: row.id as string, authorId: row.author_id as string, body: row.body as string, createdAt: row.created_at as string };
}

function mapAttachment(row: Record<string, unknown>): AdminCaseAttachment {
  return { id: row.id as string, messageId: row.message_id as string | null, mime: row.mime as string | null, size: row.size as number | null, createdAt: row.created_at as string };
}

export function createAdminCaseReadHandler(deps: Dependencies) {
  return async (request: Request): Promise<Response> => {
    const correlationId = crypto.randomUUID();
    if (request.method === "OPTIONS") return preflightResponse(correlationId);
    if (request.method !== "POST") return errorResponse(new HttpError(405, "INVALID_METHOD", "Método no permitido."), correlationId);
    try {
      await requireAdmin(request, deps.verifyJwt, deps.isAdmin);
      let body: unknown;
      try { body = await request.json(); } catch { throw new HttpError(400, "INVALID_INPUT", "Cuerpo inválido."); }
      const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
      if (input.caseId !== undefined) return successResponse(await deps.readDetail(parseDetailQuery(body)), correlationId);
      return successResponse(await deps.readPage(parseQuery(body)), correlationId);
    } catch (error) {
      if (error instanceof HttpError) return errorResponse(error, correlationId);
      return internalErrorResponse(correlationId);
    }
  };
}

export function createSupabaseCaseReader(client: SupabaseClient) {
  return {
    readPage: async (query: AdminCaseQuery): Promise<AdminCasePage> => {
      let request = client.from("support_cases").select(CASE_FIELDS, { count: "exact" }).order("created_at", { ascending: false }).order("id", { ascending: false });
      if (query.status !== "all") request = request.eq("status", query.status);
      const from = (query.page - 1) * query.pageSize;
      const { data, error, count } = await request.range(from, from + query.pageSize - 1);
      if (error) throw error;
      return { items: (data ?? []).map((row) => mapCase(row as Record<string, unknown>)), page: query.page, pageSize: query.pageSize, total: count ?? 0 };
    },
    readDetail: async (caseId: string): Promise<AdminCaseDetail> => {
      const [caseResult, messagesResult, attachmentsResult] = await Promise.all([
        client.from("support_cases").select(CASE_FIELDS).eq("id", caseId).maybeSingle(),
        client.from("case_messages").select("id, case_id, author_id, body, created_at").eq("case_id", caseId).order("created_at", { ascending: true }).order("id", { ascending: true }),
        client.from("case_attachments").select("id, case_id, message_id, mime, size, created_at").eq("case_id", caseId).order("created_at", { ascending: true }).order("id", { ascending: true }),
      ]);
      if (caseResult.error) throw caseResult.error;
      if (!caseResult.data) throw new HttpError(404, "CASE_NOT_FOUND", "Incidencia no encontrada.");
      if (messagesResult.error) throw messagesResult.error;
      if (attachmentsResult.error) throw attachmentsResult.error;
      return { item: mapCase(caseResult.data as Record<string, unknown>), messages: (messagesResult.data ?? []).map((row) => mapMessage(row as Record<string, unknown>)), attachments: (attachmentsResult.data ?? []).map((row) => mapAttachment(row as Record<string, unknown>)) };
    },
  };
}

async function isAdmin(client: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await client.from("profiles").select("is_admin").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data?.is_admin === true;
}

if (import.meta.main) {
  const client = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
  const reader = createSupabaseCaseReader(client);
  Deno.serve(createAdminCaseReadHandler({ verifyJwt: createSupabaseJwtVerifier(), isAdmin: (userId) => isAdmin(client, userId), ...reader }));
}
