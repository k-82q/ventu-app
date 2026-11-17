/**
 * Copy de los errores de acceso. Credenciales inválidas y correo ya
 * registrado muestran el mismo texto genérico: la UI nunca revela si una
 * cuenta existe (req. 2.2 / 3.2).
 */

import { AUTH_FAILURE, AuthFailure, type AuthFailureKind } from "@/lib/auth-errors";

export const AUTH_FLOW = { Login: "login", Register: "register" } as const;
export type AuthFlow = (typeof AUTH_FLOW)[keyof typeof AUTH_FLOW];

export type AuthErrorCopy = { title: string; body: string };

const CREDENTIALS: Record<AuthFlow, AuthErrorCopy> = {
  login: {
    title: "Correo o contraseña incorrectos",
    body: "Revisa los datos e inténtalo de nuevo. Si recién te registraste, confirma tu correo con el enlace que te enviamos.",
  },
  register: {
    title: "No pudimos crear la cuenta",
    body: "Revisa los datos. Si ya tienes una cuenta con este correo, inicia sesión.",
  },
};

const COMMON: Record<Exclude<AuthFailureKind, typeof AUTH_FAILURE.InvalidCredentials>, AuthErrorCopy> = {
  weak_password: {
    title: "La contraseña es muy débil",
    body: "Usa una más larga, mezclando letras y números.",
  },
  rate_limited: {
    title: "Demasiados intentos",
    body: "Espera un minuto y vuelve a intentarlo.",
  },
  network: {
    title: "Sin conexión, intenta de nuevo",
    body: "Revisa tu conexión a internet. No se envió nada.",
  },
  legal_version_stale: {
    title: "Los términos cambiaron",
    body: "Vuelve a revisar los documentos antes de crear tu cuenta.",
  },
  invalid_code: {
    title: "El código no es válido",
    body: "Revisa el último código que te enviamos o pide uno nuevo.",
  },
  same_password: {
    title: "Es tu contraseña actual",
    body: "Elige una contraseña distinta a la que usas hoy.",
  },
  unknown: {
    title: "Algo salió mal",
    body: "Inténtalo de nuevo en unos minutos.",
  },
};

export function authErrorCopy(error: unknown, flow: AuthFlow): AuthErrorCopy {
  const kind = error instanceof AuthFailure ? error.kind : AUTH_FAILURE.Unknown;
  return kind === AUTH_FAILURE.InvalidCredentials ? CREDENTIALS[flow] : COMMON[kind];
}
