import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import { requireAdmin, type AdminChecker } from "../_shared/admin-auth.ts";
import { type JwtVerifier } from "../_shared/auth.ts";
import { errorResponse, internalErrorResponse, preflightResponse, successResponse, HttpError } from "../_shared/http.ts";
import { createSupabaseJwtVerifier } from "../_shared/supabase-auth.ts";

export type PaymentFilter = "all" | "failed" | "retained";
export type AdminPaymentQuery = { filter: PaymentFilter; page: number; pageSize: number };
export type AdminPayment = {
  id: string;
  bookingId: string;
  status: string;
  grossAmountClp: number;
  authorizedAt: string | null;
  capturedAt: string | null;
  releasedAt: string | null;
  refundedAt: string | null;
  disputedAt: string | null;
  createdAt: string;
};
export type AdminPaymentPage = { items: AdminPayment[]; page: number; pageSize: number; total: number };
type Dependencies = {
  verifyJwt: JwtVerifier;
  isAdmin: AdminChecker;
  read: (query: AdminPaymentQuery) => Promise<AdminPaymentPage>;
};

const RETAINED = ["authorized_or_held", "release_pending", "disputed"];
const FIELDS = "id, booking_id, status, gross_amount, authorized_at, captured_at, released_at, refunded_at, disputed_at, created_at";
const CORS = { "access-control-allow-headers": "authorization, content-type, apikey, x-client-info", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-origin": "*" };

export function parseQuery(body: unknown): AdminPaymentQuery {
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const filter = input.filter ?? "all";
  const page = input.page ?? 1;
  const pageSize = input.pageSize ?? 50;
  if ((filter !== "all" && filter !== "failed" && filter !== "retained") || typeof page !== "number" || !Number.isInteger(page) || page < 1 || typeof pageSize !== "number" || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    throw new HttpError(400, "INVALID_INPUT", "Filtro o paginación inválidos.");
  }
  return { filter: filter as PaymentFilter, page: page as number, pageSize: pageSize as number };
}

export function mapPayment(row: Record<string, unknown>): AdminPayment {
  return {
    id: row.id as string,
    bookingId: row.booking_id as string,
    status: row.status as string,
    grossAmountClp: Number(row.gross_amount),
    authorizedAt: row.authorized_at as string | null,
    capturedAt: row.captured_at as string | null,
    releasedAt: row.released_at as string | null,
    refundedAt: row.refunded_at as string | null,
    disputedAt: row.disputed_at as string | null,
    createdAt: row.created_at as string,
  };
}

export function createAdminPaymentsHandler(deps: Dependencies) {
  return async (request: Request): Promise<Response> => {
    const correlationId = crypto.randomUUID();
    if (request.method === "OPTIONS") return preflightResponse(correlationId);
    if (request.method !== "POST") return errorResponse(new HttpError(405, "INVALID_METHOD", "Método no permitido."), correlationId);
    try {
      const actorId = await requireAdmin(request, deps.verifyJwt, deps.isAdmin);
      void actorId;
      let body: unknown;
      try { body = await request.json(); } catch { throw new HttpError(400, "INVALID_INPUT", "Cuerpo inválido."); }
      const query = parseQuery(body);
      return successResponse(await deps.read(query), correlationId);
    } catch (error) {
      if (error instanceof HttpError) return errorResponse(error, correlationId);
      return internalErrorResponse(correlationId);
    }
  };
}

export function createSupabasePaymentReader(client: SupabaseClient) {
  return async (query: AdminPaymentQuery): Promise<AdminPaymentPage> => {
    let request = client.from("payments").select(FIELDS, { count: "exact" }).order("created_at", { ascending: false }).order("id", { ascending: false });
    if (query.filter === "failed") request = request.eq("status", "failed");
    if (query.filter === "retained") request = request.in("status", RETAINED);
    const from = (query.page - 1) * query.pageSize;
    const { data, error, count } = await request.range(from, from + query.pageSize - 1);
    if (error) throw error;
    return { items: (data ?? []).map((row) => mapPayment(row as Record<string, unknown>)), page: query.page, pageSize: query.pageSize, total: count ?? 0 };
  };
}

async function isAdmin(client: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await client.from("profiles").select("is_admin").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data?.is_admin === true;
}

if (import.meta.main) {
  const client = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
  Deno.serve(createAdminPaymentsHandler({ verifyJwt: createSupabaseJwtVerifier(), isAdmin: (userId) => isAdmin(client, userId), read: createSupabasePaymentReader(client) }));
}
