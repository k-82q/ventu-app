/**
 * Vacía la caché de TanStack Query cuando no hay sesión (req. 4.2).
 * Cubre el logout explícito y también la expiración o revocación: los
 * datos de una cuenta nunca quedan visibles para la siguiente.
 */

import React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";

export function useResetCacheOnSignOut(): void {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const signedOut = session === null;

  React.useEffect(() => {
    if (signedOut) queryClient.clear();
  }, [signedOut, queryClient]);
}
