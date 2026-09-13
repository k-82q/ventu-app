/**
 * Preferencia de tema del usuario — "system" | "light" | "dark".
 * ---------------------------------------------------------------
 * El tema visual sigue viviendo en theme.native.tsx; esto solo
 * decide QUÉ modo se resuelve: seguir al sistema, o forzar claro /
 * oscuro desde Ajustes. Se persiste para que la elección sobreviva
 * a recargas, con un almacén distinto por plataforma:
 *   · web    → localStorage
 *   · nativo → expo-secure-store
 * Cualquier fallo de almacenamiento degrada a memoria: la app
 * arranca igual, solo no recuerda la elección.
 */

import React, { createContext, useContext } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

export type ThemePreference = "system" | "light" | "dark";

const KEY = "ventu.themePreference";

async function loadPreference(): Promise<ThemePreference | null> {
  try {
    const raw =
      Platform.OS === "web"
        ? globalThis.localStorage?.getItem(KEY) ?? null
        : await SecureStore.getItemAsync(KEY);
    return raw === "light" || raw === "dark" || raw === "system" ? raw : null;
  } catch {
    return null;
  }
}

async function savePreference(value: ThemePreference): Promise<void> {
  try {
    if (Platform.OS === "web") globalThis.localStorage?.setItem(KEY, value);
    else await SecureStore.setItemAsync(KEY, value);
  } catch {
    /* memoria: la sesión funciona, no persiste */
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
