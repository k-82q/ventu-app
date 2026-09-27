/**
 * Cliente Supabase único de la app.
 * ---------------------------------
 * Nadie más llama a `createClient` (P-12). La sesión se persiste en
 * SecureStore vía `secureSessionStorage` (P-07).
 *
 * Configuración: `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY`
 * (ver `.env.example`), o `extra.supabaseUrl` / `extra.supabaseAnonKey` en
 * app.json. Si falta, falla al importar con un mensaje claro.
 */

import { AppState, Platform } from "react-native";
import Constants from "expo-constants";
import { createClient, processLock, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { secureSessionStorage } from "./secure-session-storage";

const ConfigSchema = z.object({
  url: z.url(),
  anonKey: z.string().min(1),
});

function readConfig(): z.infer<typeof ConfigSchema> {
  const extra = Constants.expoConfig?.extra;
  const parsed = ConfigSchema.safeParse({
    url: process.env.EXPO_PUBLIC_SUPABASE_URL ?? extra?.supabaseUrl,
    anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? extra?.supabaseAnonKey,
  });
  if (!parsed.success) {
    throw new Error(
      "Configuración de Supabase inválida: define EXPO_PUBLIC_SUPABASE_URL y " +
        "EXPO_PUBLIC_SUPABASE_ANON_KEY (ver .env.example).",
    );
  }
  return parsed.data;
}

const config = readConfig();

export const supabase: SupabaseClient = createClient(config.url, config.anonKey, {
  auth: {
    storage: secureSessionStorage,
    storageKey: "ventu.session",
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    lock: processLock,
  },
});

// En nativo el refresco automático corre en bucle: solo en primer plano.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
}
