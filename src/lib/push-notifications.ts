/**
 * Registro de dispositivo para push y listeners de notificación.
 * Único punto de contacto con expo-notifications (P-12 análogo).
 * El token de push NO es secreto: se guarda en device-preferences, no SecureStore.
 */

import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";

import { supabase } from "./supabase";
import { readPreference, writePreference } from "./device-preferences";

const TOKEN_PREF_KEY = "ventu.pushToken";

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("default", {
    name: "Ventu",
    importance: Notifications.AndroidImportance.HIGH,
  });
}

export async function registerForPushNotifications(profileId: string): Promise<void> {
  if (Platform.OS === "web" || !Device.isDevice) return;

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== "granted") return;

  await ensureAndroidChannel();

  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  const { data: token } = await Notifications.getExpoPushTokenAsync(
    projectId ? { projectId } : undefined,
  );

  await supabase.from("device_push_tokens").upsert(
    { profile_id: profileId, expo_token: token, platform: Platform.OS },
    { onConflict: "expo_token" },
  );
  await writePreference(TOKEN_PREF_KEY, token);
}

export async function unregisterPushToken(): Promise<void> {
  const token = await readPreference(TOKEN_PREF_KEY);
  if (!token) return;
  await supabase.from("device_push_tokens").delete().eq("expo_token", token);
  await writePreference(TOKEN_PREF_KEY, "");
}

export async function refreshLastSeen(): Promise<void> {
  if (Platform.OS === "web") return;
  const token = await readPreference(TOKEN_PREF_KEY);
  if (!token) return;
  await supabase
    .from("device_push_tokens")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("expo_token", token);
}

export function addForegroundListener(
  onReceive: (n: Notifications.Notification) => void,
): Notifications.EventSubscription {
  return Notifications.addNotificationReceivedListener(onReceive);
}

export function addResponseListener(
  onTap: (deeplink: string | null) => void,
): Notifications.EventSubscription {
  return Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as Record<string, unknown> | undefined;
    onTap((data?.deeplink as string) ?? null);
  });
}
