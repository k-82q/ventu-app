/**
 * Datos de la cuenta del cliente.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/api/client";
import { getUserRoles } from "@/api/profiles";
import { useAuth } from "@/providers/AuthProvider";

export const useUserProfile = () =>
  useQuery({ queryKey: ["user-profile"], queryFn: api.getUserProfile });

export const usePaymentMethods = () =>
  useQuery({ queryKey: ["payment-methods"], queryFn: api.getPaymentMethods });

export const useNotificationPrefs = () =>
  useQuery({ queryKey: ["notification-prefs"], queryFn: api.getNotificationPrefs });

export const useNotifications = () =>
  useQuery({ queryKey: ["notifications"], queryFn: api.getNotifications });

export const useMarkNotificationRead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.markNotificationRead,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
};

/** Roles de la cuenta con sesión (req. 5.2). Se desactiva sin sesión. */
export const useUserRoles = () => {
  const userId = useAuth().user?.id;
  return useQuery({
    queryKey: ["user-roles", userId],
    queryFn: () => getUserRoles(userId as string),
    enabled: !!userId,
  });
};

/** Cambiar la comuna del cliente. Sin reintentos: lo decide el usuario. */
export const useUpdateDefaultComuna = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.updateDefaultComuna,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["user-profile"] }),
  });
};

/** Guardar nombre y móvil; refresca el perfil al terminar. */
export const useUpdatePersonalData = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.updatePersonalData,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["user-profile"] }),
  });
};
