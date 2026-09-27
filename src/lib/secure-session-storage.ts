/**
 * Almacén de la sesión de Supabase sobre SecureStore (P-07 / R-07).
 * ----------------------------------------------------------------
 * Es el único módulo de la app que toca expo-secure-store para
 * credenciales (P-13). AsyncStorage queda vetado.
 *
 * SecureStore puede rechazar valores sobre ~2048 bytes y una sesión
 * serializada (access + refresh token + usuario) suele pasarse. Por eso
 * el valor se parte en trozos:
 *   <key>.count → número de trozos
 *   <key>.0 … <key>.n-1 → contenido
 *
 * · web → no hay SecureStore: la sesión vive solo en memoria.
 * · Si SecureStore falla en el dispositivo, se avisa (sin el valor) y se
 *   degrada a memoria: la app funciona, la sesión no sobrevive al cierre.
 */

import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import type { SupportedStorage } from "@supabase/supabase-js";

/** 600 chars × 3 bytes (peor caso UTF-8 en BMP) = 1800 bytes < 2048. */
const CHUNK_CHARS = 600;

const memory = new Map<string, string>();

const countKey = (key: string) => `${key}.count`;
const chunkKey = (key: string, i: number) => `${key}.${i}`;

function split(value: string): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < value.length) {
    let end = Math.min(start + CHUNK_CHARS, value.length);
    // No cortar un par sustituto por la mitad.
    const last = value.charCodeAt(end - 1);
    if (end < value.length && last >= 0xd800 && last <= 0xdbff) end -= 1;
    chunks.push(value.slice(start, end));
    start = end;
  }
  return chunks;
}

async function readCount(key: string): Promise<number> {
  const raw = await SecureStore.getItemAsync(countKey(key));
  const n = raw === null ? 0 : Number.parseInt(raw, 10);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

async function deleteChunks(key: string, from: number, to: number): Promise<void> {
  for (let i = from; i < to; i++) await SecureStore.deleteItemAsync(chunkKey(key, i));
}

async function secureGet(key: string): Promise<string | null> {
  const n = await readCount(key);
  if (n === 0) return null;
  const parts: string[] = [];
  for (let i = 0; i < n; i++) {
    const part = await SecureStore.getItemAsync(chunkKey(key, i));
    if (part === null) {
      // Sesión corrupta: se borra y se trata como ausente (req. 1.3).
      await secureRemove(key);
      return null;
    }
    parts.push(part);
  }
  return parts.join("");
}

async function secureSet(key: string, value: string): Promise<void> {
  const previous = await readCount(key);
  const chunks = split(value);
  for (let i = 0; i < chunks.length; i++) {
    await SecureStore.setItemAsync(chunkKey(key, i), chunks[i]);
  }
  await SecureStore.setItemAsync(countKey(key), String(chunks.length));
  await deleteChunks(key, chunks.length, previous);
}

async function secureRemove(key: string): Promise<void> {
  const n = await readCount(key);
  await SecureStore.deleteItemAsync(countKey(key));
  await deleteChunks(key, 0, n);
}

function warnFallback(op: string, error: unknown): void {
  const reason = error instanceof Error ? error.message : String(error);
  console.warn(`[secure-session-storage] ${op} falló, sesión solo en memoria: ${reason}`);
}

const nativeStorage: SupportedStorage = {
  async getItem(key) {
    try {
      return (await secureGet(key)) ?? memory.get(key) ?? null;
    } catch (error) {
      warnFallback("getItem", error);
      return memory.get(key) ?? null;
    }
  },
  async setItem(key, value) {
    try {
      await secureSet(key, value);
      memory.delete(key);
    } catch (error) {
      warnFallback("setItem", error);
      memory.set(key, value);
      // Un set a medias dejaría trozos mezclados: se limpia lo persistido.
      await secureRemove(key).catch((cleanup: unknown) => warnFallback("cleanup", cleanup));
    }
  },
  async removeItem(key) {
    memory.delete(key);
    try {
      await secureRemove(key);
    } catch (error) {
      warnFallback("removeItem", error);
    }
  },
};

const memoryStorage: SupportedStorage = {
  getItem: async (key) => memory.get(key) ?? null,
  setItem: async (key, value) => {
    memory.set(key, value);
  },
  removeItem: async (key) => {
    memory.delete(key);
  },
};

export const secureSessionStorage: SupportedStorage =
  Platform.OS === "web" ? memoryStorage : nativeStorage;
