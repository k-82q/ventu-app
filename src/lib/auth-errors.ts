/**
 * Errores de autenticación tipados.
 * ---------------------------------
 * Traduce los errores de Supabase Auth a un conjunto cerrado de tipos que
 * la UI puede mostrar sin filtrar información: credenciales inválidas,
 * correo ya registrado y correo sin confirmar colapsan en el MISMO tipo
 * para no revelar si una cuenta existe (req. 2.2 / 3.2).
 */

import { isAuthApiError, isAuthRetryableFetchError, isAuthWeakPasswordError } from "@supabase/supabase-js";

export const AUTH_FAILURE = {
  /** Credenciales inválidas, correo existente o sin confirmar: mismo mensaje. */
  InvalidCredentials: "invalid_credentials",
  WeakPassword: "weak_password",
  RateLimited: "rate_limited",
  Network: "network",
  /** OBS-96: los documentos legales cambiaron entre que se mostraron y se enviaron. */
  LegalVersionStale: "legal_version_stale",
  /** Seguridad: el código del correo no es válido o venció. */
  InvalidCode: "invalid_code",
  SamePassword: "same_password",
  Unknown: "unknown",
} as const;

export type AuthFailureKind = (typeof AUTH_FAILURE)[keyof typeof AUTH_FAILURE];

export class AuthFailure extends Error {
  readonly kind: AuthFailureKind;

  constructor(kind: AuthFailureKind, options?: { cause?: unknown }) {
    super(`auth failure: ${kind}`, options);
    this.name = "AuthFailure";
    this.kind = kind;
  }
}

/** Códigos que no deben distinguirse entre sí frente al usuario. */
const CREDENTIAL_CODES: ReadonlySet<string> = new Set([
  "invalid_credentials",
  "email_not_confirmed",
  "email_exists",
  "user_already_exists",
  "user_not_found",
]);

const RATE_LIMIT_CODES: ReadonlySet<string> = new Set([
  "over_request_rate_limit",
  "over_email_send_rate_limit",
]);

function classify(error: unknown): AuthFailureKind {
  if (isAuthRetryableFetchError(error)) return AUTH_FAILURE.Network;
  if (isAuthWeakPasswordError(error)) return AUTH_FAILURE.WeakPassword;
  if (!isAuthApiError(error)) return AUTH_FAILURE.Unknown;
  const code = error.code ?? "";
  if (CREDENTIAL_CODES.has(code)) return AUTH_FAILURE.InvalidCredentials;
  if (RATE_LIMIT_CODES.has(code) || error.status === 429) return AUTH_FAILURE.RateLimited;
  if (code === "reauthentication_not_valid" || code === "reauthentication_needed") return AUTH_FAILURE.InvalidCode;
  if (code === "same_password") return AUTH_FAILURE.SamePassword;
  return AUTH_FAILURE.Unknown;
}

/** Convierte cualquier error de Supabase Auth en un `AuthFailure`. */
export function toAuthFailure(error: unknown): AuthFailure {
  if (error instanceof AuthFailure) return error;
  return new AuthFailure(classify(error), { cause: error });
}
