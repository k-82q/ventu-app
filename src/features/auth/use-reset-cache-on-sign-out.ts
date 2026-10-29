/**
 * Vacía la caché de TanStack Query cuando no hay sesión (req. 4.2).
 * Cubre el logout explícito y también la expiración o revocación: los
 * datos de una cuenta nunca quedan visibles para la siguiente.
 */

import React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { clearServiceDraft } from "@/features/connectivity/service-draft";

export function useResetCacheOnSignOut(): void {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const signedOut = session === null;
  const previousUserId = React.useRef<string | undefined>(undefined);

  React.useEffect(() => {
    const userId = session?.user.id;
    if (previousUserId.current && previousUserId.current !== userId) {
      void clearServiceDraft(previousUserId.current).catch((error: unknown) => {
        console.warn("No se pudo limpiar el borrador al cambiar de cuenta", error instanceof Error ? error.message : "error desconocido");
      });
    }
    previousUserId.current = userId;
    if (signedOut) queryClient.clear();
  }, [session, signedOut, queryClient]);
}
