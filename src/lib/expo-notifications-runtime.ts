import { Platform } from "react-native";
import Constants, { AppOwnership } from "expo-constants";

export type NotificationsModule = typeof import("expo-notifications");

/** Expo Go Android has no ExpoTopicSubscriptionModule in SDK 58. */
export function isExpoGoAndroid(): boolean {
  return Platform.OS === "android" && Constants.appOwnership === AppOwnership.Expo;
}

export async function loadNotificationsModule(): Promise<NotificationsModule | undefined> {
  if (isExpoGoAndroid()) return undefined;
  try {
    return await import("expo-notifications");
  } catch (error) {
    console.warn(`[push] módulo de notificaciones no disponible: ${String(error)}`);
    return undefined;
  }
}
