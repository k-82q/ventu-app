/**
 * Datos de la cuenta del cliente.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/api/client";
import { getUserRoles } from "@/api/profiles";
import type { NotificationPref } from "@/api/types";
import { changePassword, requestPasswordChangeCode } from "@/lib/auth";
import { useAuth } from "@/providers/AuthProvider";

export const useUserProfile = () =>
  useQuery({ queryKey: ["user-profile"], queryFn: api.getUserProfile });

export const usePaymentMethods = () =>
  useQuery({ queryKey: ["payment-methods"], queryFn: api.getPaymentMethods });

export const useNotificationPrefs = () =>
  useQuery({ queryKey: ["notification-prefs"], queryFn: api.getNotificationPrefs });

/** Interruptor optimista: cambia la caché al tiro y vuelve atrás si el upsert falla. */
export const useSetNotificationPref = () => {
  const qc = useQueryClient();
  const queryKey = ["notification-prefs"];
  return useMutation({
    mutationFn: api.setNotificationPref,
    retry: false,
    onMutate: async ({ key, enabled }) => {
      await qc.cancelQueries({ queryKey });
      const previous = qc.getQueryData<NotificationPref[]>(queryKey);
      qc.setQueryData<NotificationPref[]>(queryKey, (list) =>
        list?.map((p) => (p.id === key ? { ...p, enabled } : p)));
      return { previous };
    },
    onError: (_error, _input, ctx) => qc.setQueryData(queryKey, ctx?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey }),
  });
};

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

/** Seguridad: código al correo y cambio de contraseña. Sin reintentos: acciones explícitas. */
export const useRequestPasswordCode = () => useMutation({ mutationFn: requestPasswordChangeCode, retry: false });

export const useChangePassword = () =>
  useMutation({ mutationFn: ({ password, code }: { password: string; code: string }) => changePassword(password, code), retry: false });
