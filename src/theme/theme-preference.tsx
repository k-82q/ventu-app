/**
 * Preferencia de tema del usuario — "system" | "light" | "dark".
 * ---------------------------------------------------------------
 * El tema visual sigue viviendo en theme.native.tsx; esto solo
 * decide QUÉ modo se resuelve: seguir al sistema, o forzar claro /
 * oscuro desde Ajustes. Se persiste para que la elección
 * sobreviva a recargas vía `src/lib/device-preferences` (localStorage
 * en web, SecureStore en nativo). Si el almacén falla se avisa y se
 * degrada a memoria: la app arranca igual, solo no recuerda la elección.
 */

import React, { createContext, useContext } from "react";
import { readPreference, writePreference } from "@/lib/device-preferences";

export type ThemePreference = "system" | "light" | "dark";

const KEY = "ventu.themePreference";

function warnStorage(op: string, error: unknown): void {
  const reason = error instanceof Error ? error.message : String(error);
  console.warn(`[theme-preference] ${op} falló, se usa memoria: ${reason}`);
}

async function loadPreference(): Promise<ThemePreference | null> {
  try {
    const raw = await readPreference(KEY);
    return raw === "light" || raw === "dark" || raw === "system" ? raw : null;
  } catch (error) {
    warnStorage("load", error);
    return null;
  }
}

async function savePreference(value: ThemePreference): Promise<void> {
  try {
    await writePreference(KEY, value);
  } catch (error) {
    warnStorage("save", error);
  }
}

type Ctx = { preference: ThemePreference; setPreference: (p: ThemePreference) => void };

const ThemePreferenceContext = createContext<Ctx>({
  preference: "system",
  setPreference: () => {},
});

export const useThemePreference = () => useContext(ThemePreferenceContext);

export function ThemePreferenceProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPref] = React.useState<ThemePreference>("system");

  React.useEffect(() => {
    let alive = true;
    loadPreference().then((p) => {
      if (alive && p) setPref(p);
    });
    return () => {
      alive = false;
    };
  }, []);

  const setPreference = React.useCallback((p: ThemePreference) => {
    setPref(p);
    void savePreference(p);
  }, []);

  const value = React.useMemo(() => ({ preference, setPreference }), [preference, setPreference]);

  return (
    <ThemePreferenceContext.Provider value={value}>{children}</ThemePreferenceContext.Provider>
  );
}
