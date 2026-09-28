/**
 * Datos de la cuenta del cliente. Lecturas y alta de direcciones; editar
 * el perfil y medios de pago llega después.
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

/** Roles de la cuenta con sesión (req. 5.2). Se desactiva sin sesión. */
export const useUserRoles = () => {
  const userId = useAuth().user?.id;
  return useQuery({
    queryKey: ["user-roles", userId],
    queryFn: () => getUserRoles(userId as string),
    enabled: !!userId,
  });
};

/** Alta de dirección; al terminar refresca la lista (useAddresses). */
export const useCreateAddress = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createAddress,
    retry: false,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["addresses"] }),
  });
};
