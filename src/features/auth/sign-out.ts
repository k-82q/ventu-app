/**
 * Acción del botón «Cerrar sesión» (perfil del cliente y del maestro).
 * Deshabilita el botón mientras dura; si `signOut` falla, lo devuelve a su
 * estado y avisa al usuario. Al salir bien no se re-habilita: la sesión
 * pasa a null, la caché se vacía (useResetCacheOnSignOut) y la pantalla se
 * desmonta.
 */

import type { AuthErrorCopy } from "./messages";

export const SIGN_OUT_FAILED: AuthErrorCopy = {
  title: "No pudimos cerrar tu sesión",
  body: "Revisa tu conexión e intenta de nuevo.",
};

export async function runSignOut({
  signOut,
  setLeaving,
  onError,
}: {
  signOut: () => Promise<void>;
  setLeaving: (leaving: boolean) => void;
  onError: (copy: AuthErrorCopy) => void;
}): Promise<void> {
  setLeaving(true);
  try {
    await signOut();
  } catch (error: unknown) {
    console.warn(`[auth] cerrar sesión falló: ${error instanceof Error ? error.message : "error desconocido"}`);
    setLeaving(false);
    onError(SIGN_OUT_FAILED);
  }
}
