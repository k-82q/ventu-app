/**
 * Contexto de sesión de la app. `useAuth()` es la única forma de leer
 * o cambiar la sesión desde pantallas y features.
 * ---------------------------------------------------------------
 * Al montar: restaura la sesión guardada (`getSession`, req. 1.1) y se
 * suscribe a `onAuthStateChange` (req. 6.1). Desde ahí, TODO cambio de
 * sesión (login, logout, refresco de token, revocación) entra por la
 * suscripción (req. 6.2 / 5.3): las acciones no tocan el estado a mano.
 * Al desmontar: cancela la suscripción.
 */

import React, { createContext, useContext } from "react";
import * as auth from "@/lib/auth";
import type { Session, SignUpResult, User } from "@/lib/auth";

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  /** true mientras se restaura la sesión al arrancar (req. 1.2). */
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  /** Devuelve si hay que confirmar el correo antes de entrar (req. 3.3). */
  signUp: (
    email: string,
    password: string,
    fullName: string,
    acceptances: { slug: string; version: string }[],
  ) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth() debe usarse dentro de <AuthProvider>.");
  return value;
}

const actions = {
  signIn: async (email: string, password: string) => {
    await auth.signIn(email, password);
  },
  signUp: auth.signUp,
  signOut: auth.signOut,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<Session | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let alive = true;
    auth
      .getSession()
      .then((restored) => {
        if (alive) setSession(restored);
      })
      .catch((error: unknown) => {
        // Solo llega aquí un fallo de red: la sesión guardada se conserva
        // y se reintenta en el próximo arranque o refresco.
        const reason = error instanceof Error ? error.message : String(error);
        console.warn(`[AuthProvider] no se pudo restaurar la sesión: ${reason}`);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    const subscription = auth.onAuthStateChange((_event, next) => {
      if (alive) setSession(next);
    });

    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  const value = React.useMemo<AuthContextValue>(
    () => ({ user: session?.user ?? null, session, loading, ...actions }),
    [session, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
