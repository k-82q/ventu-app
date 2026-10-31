import { createCommandHandler } from "../_shared/command.ts";
import { HttpError } from "../_shared/http.ts";
import { adminClient, assertModerationAccepted, mapModerationError, parseReason, parseUuid } from "../_shared/moderation.ts";
import { createSupabaseJwtVerifier } from "../_shared/supabase-auth.ts";

export function parseInput(body: unknown, idempotencyKey: string | null) {
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  if (!idempotencyKey) throw new HttpError(400, "INVALID_IDEMPOTENCY_KEY", "Falta Idempotency-Key.");
  if (Object.keys(input).some((key) => ["actorId", "actor_id", "userId", "user_id", "isAdmin", "role"].includes(key))) throw new HttpError(400, "INVALID_INPUT", "Payload inválido.");
  if (typeof input.suspended !== "boolean") throw new HttpError(400, "INVALID_INPUT", "suspended debe ser booleano.");
  return { targetId: parseUuid(input.targetId, "targetId"), suspended: input.suspended, reason: parseReason(input.reason) };
}

export function createAdminUserSuspendHandler(verifyJwt = createSupabaseJwtVerifier()) {
  return createCommandHandler({ verifyJwt, requireIdempotency: true, handler: async (ctx) => {
    let input;
    try { input = parseInput(await ctx.request.json(), ctx.idempotencyKey); } catch (error) { if (error instanceof HttpError) throw error; throw new HttpError(400, "INVALID_INPUT", "Payload inválido."); }
    try {
      const { data, error } = await adminClient().rpc("admin_user_suspend", { p_actor_id: ctx.userId, p_target_id: input.targetId, p_suspended: input.suspended, p_reason: input.reason, p_idempotency_key: ctx.idempotencyKey });
      if (error) throw error;
      assertModerationAccepted(data);
      return { data };
    } catch (error) { if (error instanceof HttpError) throw error; throw mapModerationError(error); }
  } });
}

if (import.meta.main) Deno.serve(createAdminUserSuspendHandler());
