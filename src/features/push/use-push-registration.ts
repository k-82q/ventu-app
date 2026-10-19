/**
 * Conecta el ciclo de vida del push (OBS-42) con la sesión y la
 * navegación: registra el token al iniciar sesión, sigue sus rotaciones,
 * y al tocar una notificación navega por deep link invalidando toda la
 * caché de TanStack Query — la pantalla de destino reconsulta el backend
 * en vez de confiar en el texto del push.
 */

import React from "react";
import type { Href } from "expo-router";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { addDeepLinkListener, consumeInitialDeepLink } from "@/lib/push-deeplinks";
import { addTokenRotationListener, registerForPushNotifications } from "@/lib/push-notifications";

export function usePushRegistration(): void {
  const { user } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();

  const openDeepLink = React.useCallback(
    (deeplink: string) => {
      qc.invalidateQueries();
      router.push(deeplink as Href);
    },
    [qc, router],
  );

  React.useEffect(() => {
    if (!user) return;
    void registerForPushNotifications(user.id);
    const rotation = addTokenRotationListener(user.id);
    const response = addDeepLinkListener(openDeepLink);
    return () => {
      rotation?.remove();
      response?.remove();
    };
    // Solo re-suscribir cuando cambia el id: `user` cambia de referencia en
    // cada refresco de token y no hay que rehacer el registro por eso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, openDeepLink]);

  React.useEffect(() => {
    if (!user) return;
    void consumeInitialDeepLink().then((deeplink) => {
      if (deeplink) openDeepLink(deeplink);
    });
  }, [user, openDeepLink]);
}
