/**
 * Contexto de sesión de la app. `useAuth()` es la única forma de leer
 * o cambiar la sesión desde pantallas y features.
 */

import React, { createContext, useContext } from "react";
import { AppState } from "react-native";
import * as auth from "@/lib/auth";
import type { Session, SignUpResult, User } from "@/lib/auth";
import {
  registerForPushNotifications,
  refreshLastSeen,
  unregisterPushToken,
} from "@/lib/push-notifications";

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth() debe usarse dentro de <AuthProvider>.");
  return value;
}

async function wrappedSignOut(): Promise<void> {
  try {
    await unregisterPushToken();
  } catch (e: unknown) {
    const reason = e instanceof Error ? e.message : String(e);
    console.warn(`[push] no se pudo borrar el token: ${reason}`);
  }
  await auth.signOut();
}

const actions = {
  signIn: async (email: string, password: string) => {
    await auth.signIn(email, password);
  },
  signUp: auth.signUp,
  signOut: wrappedSignOut,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<Session | null>(null);
  const [loading, setLoading] = React.useState(true);
  const didRegisterPush = React.useRef(false);

  React.useEffect(() => {
    let alive = true;
    auth
      .getSession()
      .then((restored) => {
        if (alive) setSession(restored);
      })
      .catch((error: unknown) => {
        const reason = error instanceof Error ? error.message : String(error);
        console.warn(`[AuthProvider] no se pudo restaurar la sesión: ${reason}`);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    const subscription = auth.onAuthStateChange((event, next) => {
      if (alive) setSession(next);
      if (event === "SIGNED_IN" && next?.user && !didRegisterPush.current) {
        didRegisterPush.current = true;
        registerForPushNotifications(next.user.id).catch((e: unknown) => {
          const reason = e instanceof Error ? e.message : String(e);
          console.warn(`[push] registro falló: ${reason}`);
        });
      }
      if (event === "SIGNED_OUT") didRegisterPush.current = false;
    });

    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  const hasSession = session !== null;
  React.useEffect(() => {
    if (!hasSession) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void refreshLastSeen();
    });
    return () => sub.remove();
  }, [hasSession]);

  const value = React.useMemo<AuthContextValue>(
    () => ({ user: session?.user ?? null, session, loading, ...actions }),
    [session, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
