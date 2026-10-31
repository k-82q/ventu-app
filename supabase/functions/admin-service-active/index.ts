import { createCommandHandler } from "../_shared/command.ts";
import { HttpError } from "../_shared/http.ts";
import { adminClient, assertModerationAccepted, mapModerationError, parseReason, parseUuid } from "../_shared/moderation.ts";
import { createSupabaseJwtVerifier } from "../_shared/supabase-auth.ts";

export function parseInput(body: unknown, idempotencyKey: string | null) {
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  if (!idempotencyKey) throw new HttpError(400, "INVALID_IDEMPOTENCY_KEY", "Falta Idempotency-Key.");
  if (Object.keys(input).some((key) => ["actorId", "actor_id", "userId", "user_id", "isAdmin", "role", "evidenceUrl", "evidence_url"].includes(key))) throw new HttpError(400, "INVALID_INPUT", "Payload inválido.");
  if (typeof input.isActive !== "boolean") throw new HttpError(400, "INVALID_INPUT", "isActive inválido.");
  const evidenceIds = Array.isArray(input.evidenceIds) ? input.evidenceIds.map((id) => parseUuid(id, "evidenceId")) : [];
  if (evidenceIds.length === 0) throw new HttpError(400, "INVALID_EVIDENCE", "Debes indicar evidencia.");
  return { serviceId: parseUuid(input.serviceId, "serviceId"), isActive: input.isActive, reason: parseReason(input.reason), evidenceIds };
}

export function createAdminServiceActiveHandler(verifyJwt = createSupabaseJwtVerifier()) {
  return createCommandHandler({ verifyJwt, requireIdempotency: true, handler: async (ctx) => {
    let input;
    try { input = parseInput(await ctx.request.json(), ctx.idempotencyKey); } catch (error) { if (error instanceof HttpError) throw error; throw new HttpError(400, "INVALID_INPUT", "Payload inválido."); }
    try {
      const { data, error } = await adminClient().rpc("admin_service_active", { p_actor_id: ctx.userId, p_service_id: input.serviceId, p_is_active: input.isActive, p_reason: input.reason, p_evidence_ids: input.evidenceIds, p_idempotency_key: ctx.idempotencyKey });
      if (error) throw error;
      assertModerationAccepted(data);
      return { data };
    } catch (error) { if (error instanceof HttpError) throw error; throw mapModerationError(error); }
  } });
}

if (import.meta.main) Deno.serve(createAdminServiceActiveHandler());
