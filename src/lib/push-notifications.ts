/**
 * Ciclo de vida del token de push (OBS-42): registro, rotación y
 * revocación contra `device_push_tokens`. El token de push no es
 * secreto, así que se guarda con `device-preferences`, no SecureStore.
 *
 * Expo Go deja de recibir push remotos desde el SDK 53 — esto solo se
 * puede probar en un development build. Sin `extra.eas.projectId` en
 * `app.json` (falta vincular el proyecto a EAS), el registro se omite
 * en silencio: ver nota en GUIA_DESARROLLO.md.
 */

import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";

import { supabase } from "./supabase";
import { readPreference, writePreference } from "./device-preferences";

const TOKEN_PREF_KEY = "ventu.pushToken";

function getProjectId(): string | undefined {
  return Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("default", {
    name: "Ventu",
    importance: Notifications.AndroidImportance.HIGH,
  });
}

async function fetchExpoToken(): Promise<string | undefined> {
  const projectId = getProjectId();
  if (!projectId) {
    console.warn("[push] falta extra.eas.projectId en app.json; no se puede obtener el token de Expo.");
    return undefined;
  }
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return data;
}

async function upsertToken(profileId: string, token: string): Promise<void> {
  const { error } = await supabase.from("device_push_tokens").upsert(
    { profile_id: profileId, expo_token: token, platform: Platform.OS, last_seen_at: new Date().toISOString() },
    { onConflict: "expo_token" },
  );
  if (error) {
    console.warn(`[push] no se pudo registrar el token: ${error.message}`);
    return;
  }
  await writePreference(TOKEN_PREF_KEY, token);
}

/** Pide permiso si falta, obtiene el token de Expo y lo registra para este perfil. */
export async function registerForPushNotifications(profileId: string): Promise<void> {
  if (Platform.OS === "web" || !Device.isDevice) return;

  const { status: existing } = await Notifications.getPermissionsAsync();
  const finalStatus = existing === "granted" ? existing : (await Notifications.requestPermissionsAsync()).status;
  if (finalStatus !== "granted") return;

  await ensureAndroidChannel();
  const token = await fetchExpoToken();
  if (token) await upsertToken(profileId, token);
}

/**
 * El SDK avisa cuando el token rota, pero no entrega el token de Expo
 * listo para usar en el callback — se vuelve a pedir con
 * `getExpoPushTokenAsync` para no asumir la forma del payload nativo.
 */
export function addTokenRotationListener(profileId: string): Notifications.EventSubscription | undefined {
  if (Platform.OS === "web" || !Device.isDevice) return undefined;
  return Notifications.addPushTokenListener(() => {
    void fetchExpoToken().then((token) => {
      if (token) void upsertToken(profileId, token);
    });
  });
}

/** Borra el token del dispositivo actual. Se llama ANTES de cerrar sesión (necesita el JWT para RLS). */
export async function unregisterPushToken(): Promise<void> {
  const token = await readPreference(TOKEN_PREF_KEY);
  if (!token) return;
  const { error } = await supabase.from("device_push_tokens").delete().eq("expo_token", token);
  if (error) {
    console.warn(`[push] no se pudo revocar el token: ${error.message}`);
    return;
  }
  await writePreference(TOKEN_PREF_KEY, "");
}
