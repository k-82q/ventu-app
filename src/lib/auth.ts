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
import { AUTH_FAILURE, toAuthFailure } from "./auth-errors";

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
 * Req. 3.1: crea la cuenta. `full_name` va en `options.data` para que el
 * trigger `handle_new_user` lo copie a `profiles`.
 *
 * Si el correo ya existe y la confirmación está activa, Supabase responde
 * igual que un registro nuevo (sin sesión): se muestra «Revisa tu correo»
 * y no se filtra la existencia de la cuenta (req. 3.2).
 */
export async function signUp(email: string, password: string, fullName: string): Promise<SignUpResult> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { full_name: fullName.trim() } },
  });
  if (error) throw toAuthFailure(error);
  return { session: data.session, needsEmailConfirmation: data.session === null };
}

/**
 * Req. 4.1: cierra sesión y borra el JWT de SecureStore.
 *
 * Supabase borra la sesión local aunque falle la revocación en el
 * servidor (p. ej. sin red). Ese fallo no deja al usuario con sesión en el
 * dispositivo, así que se registra y no se propaga: el logout local ya
 * ocurrió y la UI debe continuar hacia el login.
 */
export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) {
    const failure = toAuthFailure(error);
    console.warn(`[auth] revocación remota falló (${failure.kind}); sesión local borrada`);
  }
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
