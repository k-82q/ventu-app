/**
 * Datos de la cuenta del cliente. Solo lecturas por ahora: editar
 * el perfil, direcciones y medios de pago llega con la auth real
 * (Supabase + SecureStore). Las firmas ya quedan listas para eso.
 */

import { useQuery } from "@tanstack/react-query";
import * as api from "@/api/client";

export const useUserProfile = () =>
  useQuery({ queryKey: ["user-profile"], queryFn: api.getUserProfile });

export const usePaymentMethods = () =>
  useQuery({ queryKey: ["payment-methods"], queryFn: api.getPaymentMethods });

export const useNotificationPrefs = () =>
  useQuery({ queryKey: ["notification-prefs"], queryFn: api.getNotificationPrefs });

export const useNotifications = () =>
  useQuery({ queryKey: ["notifications"], queryFn: api.getNotifications });
