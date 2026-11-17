/**
 * Funciones de autenticación sobre el cliente Supabase único.
 * -----------------------------------------------------------
 * Contrato: cada función resuelve con su resultado o LANZA un
 * `AuthFailure` tipado (ver auth-errors.ts). Nunca devuelve el par
 * `{ data, error }` de Supabase, para que ningún llamador pueda olvidar
 * revisar `error` (P-16).
 *
 * La persistencia del JWT la hace el storage adapter de supabase.ts
 * (SecureStore); aquí no se toca almacenamiento directamente.
 */

import type { AuthChangeEvent, Session, Subscription } from "@supabase/supabase-js";

import { supabase } from "./supabase";
import { AUTH_FAILURE, AuthFailure, toAuthFailure } from "./auth-errors";
import { CommandError, invokeCommand } from "./commands";
import { unregisterPushToken } from "./push-notifications";

// Tipos de sesión para el resto de la app, que no puede importar supabase-js (P-12).
export type { AuthChangeEvent, Session, Subscription, User } from "@supabase/supabase-js";

export type SignUpResult = {
  /** `null` cuando Supabase exige confirmar el correo antes de iniciar sesión. */
  session: Session | null;
  /** Req. 3.3: mostrar «Revisa tu correo» en vez de entrar. */
  needsEmailConfirmation: boolean;
};

/** Req. 2.1: inicia sesión; el adapter persiste la sesión en SecureStore. */
export async function signIn(email: string, password: string): Promise<Session> {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw toAuthFailure(error);
  return data.session;
}

/**
 * Req. 3.1 + OBS-96: crea la cuenta a través de `auth-signup`, que valida
 * server-side que los documentos legales aceptados siguen vigentes y
 * registra el consentimiento con el `user_id` recién creado — nunca se
 * envían `user_id`, hash ni `accepted_at` desde el cliente.
 *
 * Si el correo ya existe y la confirmación está activa, el backend
 * responde igual que un alta nueva (sin sesión): se muestra «Revisa tu
 * correo» y no se filtra la existencia de la cuenta (req. 3.2) — el mismo
 * comportamiento que ya tenía `supabase.auth.signUp()`, ahora detrás del
 * Edge Function.
 */
export async function signUp(
  email: string,
  password: string,
  fullName: string,
  acceptances: { slug: string; version: string }[],
): Promise<SignUpResult> {
  try {
    const result = await invokeCommand("auth-signup", { email: email.trim(), password, fullName: fullName.trim(), acceptances });
    const typed = result as { session: Session | null; needsEmailConfirmation: boolean };
    return typed;
  } catch (error) {
    if (error instanceof CommandError && error.code === "LEGAL_VERSION_STALE") {
      throw new AuthFailure(AUTH_FAILURE.LegalVersionStale, { cause: error });
    }
    if (error instanceof CommandError && error.code === "WEAK_PASSWORD") {
      throw new AuthFailure(AUTH_FAILURE.WeakPassword, { cause: error });
    }
    throw toAuthFailure(error);
  }
}

/**
 * Req. 4.1: cierra sesión y borra el JWT de SecureStore.
 *
 * Revoca el token de push ANTES de cerrar sesión (OBS-42): borrar la fila
 * de `device_push_tokens` necesita el JWT vigente por RLS, así que después
 * de `auth.signOut()` ya sería tarde. Un fallo acá tampoco bloquea el
 * logout — el dispositivo puede quedar con un token huérfano, que el
 * backend descarta solo cuando Expo lo reporta inválido.
 *
 * Supabase borra la sesión local aunque falle la revocación en el
 * servidor (p. ej. sin red). Ese fallo no deja al usuario con sesión en el
 * dispositivo, así que se registra y no se propaga: el logout local ya
 * ocurrió y la UI debe continuar hacia el login.
 */
export async function signOut(): Promise<void> {
  await unregisterPushToken().catch((error: unknown) => {
    console.warn(`[auth] no se pudo revocar el token de push: ${String(error)}`);
  });

  const { error } = await supabase.auth.signOut();
  if (error) {
    const failure = toAuthFailure(error);
    console.warn(`[auth] revocación remota falló (${failure.kind}); sesión local borrada`);
  }
}

/** Seguridad: envía al correo el código que pide `changePassword`. */
export async function requestPasswordChangeCode(): Promise<void> {
  const { error } = await supabase.auth.reauthenticate();
  if (error) throw toAuthFailure(error);
}

/**
 * Seguridad: cambia la contraseña con el código del correo y cierra las
 * demás sesiones. Supabase solo valida el código con «Secure password
 * change» activo y sesión de más de 24 h (ver GUIA_DESARROLLO.md). Si cerrar las
 * otras sesiones falla, la contraseña ya cambió: se informa, no se lanza.
 */
export async function changePassword(password: string, nonce: string): Promise<{ otherSessionsClosed: boolean }> {
  const { error } = await supabase.auth.updateUser({ password, nonce });
  if (error) throw toAuthFailure(error);
  const { error: othersError } = await supabase.auth.signOut({ scope: "others" });
  return { otherSessionsClosed: !othersError };
}

/**
 * Req. 1.1 / 1.3: restaura la sesión guardada. Si el token es inválido o
 * no se puede refrescar, se borra la sesión local y se devuelve `null`.
 * Un fallo de red se propaga: no es motivo para cerrar la sesión.
 */
export async function getSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession();
  if (!error) return data.session;

  const failure = toAuthFailure(error);
  if (failure.kind === AUTH_FAILURE.Network) throw failure;
  await supabase.auth.signOut({ scope: "local" });
  return null;
}

/**
 * Req. 6.1 / 6.2: suscripción a cambios de sesión (SIGNED_IN, SIGNED_OUT,
 * TOKEN_REFRESHED…). Quien suscribe debe llamar `unsubscribe()` al
 * desmontar.
 */
export function onAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
): Subscription {
  return supabase.auth.onAuthStateChange(callback).data.subscription;
}
