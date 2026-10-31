import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import { HttpError } from "./http.ts";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
}

export function parseReason(value: unknown): string {
  if (typeof value !== "string" || value.trim().length < 1 || value.trim().length > 500) {
    throw new HttpError(400, "INVALID_INPUT", "La razón es obligatoria y debe tener entre 1 y 500 caracteres.");
  }
  return value.trim();
}

export function parseUuid(value: unknown, field: string): string {
  if (typeof value !== "string" || !UUID.test(value)) throw new HttpError(400, "INVALID_INPUT", `${field} inválido.`);
  return value;
}

export async function requireActiveActor(db: SupabaseClient, userId: string): Promise<void> {
  const { data, error } = await db.from("profiles").select("suspended_at").eq("id", userId).maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(403, "ACTOR_PROFILE_NOT_FOUND", "La cuenta no está habilitada.");
  if (data.suspended_at) throw new HttpError(403, "SUSPENDED_ACTOR", "Tu cuenta está suspendida.");
}

export function assertModerationAccepted(data: unknown): void {
  if (data && typeof data === "object" && (data as Record<string, unknown>).ok === false) {
    const code = String((data as Record<string, unknown>).errorCode ?? "MODERATION_FAILED");
    throw new HttpError(code === "NOT_ADMIN" || code === "ADMIN_TARGET_PROTECTED" ? 403 : 409, code, "La operación de moderación fue rechazada.");
  }
}

export function mapModerationError(error: unknown): HttpError {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("ADMIN_TARGET_PROTECTED")) return new HttpError(403, "ADMIN_TARGET_PROTECTED", "Las cuentas administrativas no pueden modificarse aquí.");
  if (message.includes("NOT_ADMIN")) return new HttpError(403, "FORBIDDEN", "No tienes permisos para moderar.");
  if (message.includes("SUSPENDED_ACTOR")) return new HttpError(403, "SUSPENDED_ACTOR", "Tu cuenta está suspendida.");
  if (message.includes("ACTOR_PROFILE_NOT_FOUND")) return new HttpError(403, "ACTOR_PROFILE_NOT_FOUND", "La cuenta no está habilitada.");
  if (message.includes("EVIDENCE_REQUIRED") || message.includes("EVIDENCE_NOT_FOUND")) return new HttpError(400, "INVALID_EVIDENCE", "La evidencia debe pertenecer a una incidencia existente.");
  if (message.includes("IDEMPOTENCY_MISMATCH")) return new HttpError(409, "IDEMPOTENCY_MISMATCH", "La clave ya fue usada con otra solicitud.");
  if (message.includes("SERVICE_NOT_FOUND")) return new HttpError(404, "SERVICE_NOT_FOUND", "Servicio no encontrado.");
  if (message.includes("TARGET_NOT_FOUND")) return new HttpError(404, "USER_NOT_FOUND", "Usuario no encontrado.");
  return new HttpError(500, "MODERATION_FAILED", "No se pudo completar la moderación.");
}
