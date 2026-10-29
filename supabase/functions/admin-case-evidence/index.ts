import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import { requireAdmin, type AdminChecker } from "../_shared/admin-auth.ts";
import { type JwtVerifier } from "../_shared/auth.ts";
import { errorResponse, internalErrorResponse, preflightResponse, successResponse, HttpError } from "../_shared/http.ts";
import { createSupabaseJwtVerifier } from "../_shared/supabase-auth.ts";

type EvidenceQuery = { caseId: string; attachmentId: string };
type Dependencies = { verifyJwt: JwtVerifier; isAdmin: AdminChecker; sign: (query: EvidenceQuery, actorId: string) => Promise<{ url: string; expiresIn: number }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseQuery(body: unknown): EvidenceQuery {
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  if (typeof input.caseId !== "string" || !UUID.test(input.caseId) || typeof input.attachmentId !== "string" || !UUID.test(input.attachmentId)) throw new HttpError(400, "INVALID_INPUT", "Evidencia inválida.");
  return { caseId: input.caseId, attachmentId: input.attachmentId };
}

export function createAdminCaseEvidenceHandler(deps: Dependencies) {
  return async (request: Request): Promise<Response> => {
    const correlationId = crypto.randomUUID();
    if (request.method === "OPTIONS") return preflightResponse(correlationId);
    if (request.method !== "POST") return errorResponse(new HttpError(405, "INVALID_METHOD", "Método no permitido."), correlationId);
    try {
      const actorId = await requireAdmin(request, deps.verifyJwt, deps.isAdmin);
      let body: unknown;
      try { body = await request.json(); } catch { throw new HttpError(400, "INVALID_INPUT", "Cuerpo inválido."); }
      return successResponse(await deps.sign(parseQuery(body), actorId), correlationId);
    } catch (error) {
      if (error instanceof HttpError) return errorResponse(error, correlationId);
      return internalErrorResponse(correlationId);
    }
  };
}

export function createSupabaseEvidenceSigner(client: SupabaseClient) {
  return async (query: EvidenceQuery, actorId: string) => {
    const { data, error } = await client.rpc("create_support_case_signed_url", { p_case_id: query.caseId, p_attachment_id: query.attachmentId, p_actor_id: actorId });
    if (error) {
      if (error.message.includes("CASE_FORBIDDEN")) throw new HttpError(403, "EVIDENCE_FORBIDDEN", "No autorizado para esta evidencia.");
      throw error;
    }
    const path = Array.isArray(data) ? data[0]?.path : data?.path;
    if (typeof path !== "string" || !path) throw new HttpError(404, "EVIDENCE_NOT_FOUND", "Evidencia no encontrada.");
    const expiresIn = 300;
    const signed = await client.storage.from("case-attachments").createSignedUrl(path, expiresIn);
    if (signed.error || !signed.data?.signedUrl) throw signed.error ?? new Error("SIGNED_URL_FAILED");
    return { url: signed.data.signedUrl, expiresIn };
  };
}

async function isAdmin(client: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await client.from("profiles").select("is_admin").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data?.is_admin === true;
}

if (import.meta.main) {
  const client = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
  Deno.serve(createAdminCaseEvidenceHandler({ verifyJwt: createSupabaseJwtVerifier(), isAdmin: (userId) => isAdmin(client, userId), sign: (query, actorId) => createSupabaseEvidenceSigner(client)(query, actorId) }));
}
