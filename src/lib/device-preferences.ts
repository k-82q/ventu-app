/**
 * Preferencias locales del dispositivo (no secretas: tema, etc.).
 * ---------------------------------------------------------------
 * Único acceso a SecureStore fuera de la sesión (P-13). Un almacén
 * por plataforma:
 *   · web    → localStorage
 *   · nativo → expo-secure-store
 * Los errores se propagan: quien llama decide cómo degradar.
 */

import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

export async function readPreference(key: string): Promise<string | null> {
  if (Platform.OS === "web") return globalThis.localStorage?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

export async function writePreference(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") globalThis.localStorage?.setItem(key, value);
  else await SecureStore.setItemAsync(key, value);
}

export async function deletePreference(key: string): Promise<void> {
  if (Platform.OS === "web") globalThis.localStorage?.removeItem(key);
  else await SecureStore.deleteItemAsync(key);
}
