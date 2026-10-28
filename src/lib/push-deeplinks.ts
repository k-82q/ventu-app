/**
 * Deep link de una notificación push (OBS-42). Solo lee `data.deeplink`
 * del payload — la UI de destino siempre reconsulta el backend, nunca
 * confía en el texto del push.
 */

import { Platform } from "react-native";
import type { EventSubscription, NotificationResponse } from "expo-notifications";
import { loadNotificationsModule } from "./expo-notifications-runtime";

function readDeeplink(response: NotificationResponse): string | undefined {
  const data = response.notification.request.content.data as Record<string, unknown> | undefined;
  return typeof data?.deeplink === "string" ? data.deeplink : undefined;
}

/** Push tocado con la app abierta o en segundo plano. */
export async function addDeepLinkListener(onDeepLink: (deeplink: string) => void): Promise<EventSubscription | undefined> {
  if (Platform.OS === "web") return undefined;
  const Notifications = await loadNotificationsModule();
  if (!Notifications) return undefined;
  try {
    return Notifications.addNotificationResponseReceivedListener((response) => {
      const deeplink = readDeeplink(response);
      if (deeplink) onDeepLink(deeplink);
    });
  } catch (error) {
    console.warn(`[push] no se pudo suscribir a deep links: ${String(error)}`);
    return undefined;
  }
}

/**
 * Push que abrió la app desde cerrada (cold start). Expo recuerda la
 * última respuesta hasta que se limpia explícitamente — si no se
 * limpiara, el próximo arranque navegaría otra vez al mismo deep link.
 */
export async function consumeInitialDeepLink(): Promise<string | undefined> {
  if (Platform.OS === "web") return undefined;
  const Notifications = await loadNotificationsModule();
  if (!Notifications) return undefined;
  try {
    const response = await Notifications.getLastNotificationResponseAsync();
    await Notifications.clearLastNotificationResponseAsync();
    return response ? readDeeplink(response) : undefined;
  } catch (error) {
    console.warn(`[push] no se pudo leer el deep link inicial: ${String(error)}`);
    return undefined;
  }
}
