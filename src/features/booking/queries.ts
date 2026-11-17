import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppState } from "react-native";
import React from "react";
import * as api from "@/api/client";
import { runOnlineAction } from "@/lib/network";

export const useBookings = () =>
  useQuery({ queryKey: ["bookings"], queryFn: api.getBookings });

export const useBooking = (id: string) =>
  useQuery({
    queryKey: ["booking", id],
    queryFn: () => api.getBooking(id),
    enabled: !!id,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && !["completed", "cancelled", "rejected"].includes(status) ? 10000 : false;
    },
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

export const useConfirmationCode = (bookingId: string, enabled: boolean) => {
  const queryClient = useQueryClient();
  const [isAppActive, setIsAppActive] = React.useState(AppState.currentState === "active");

  React.useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      const active = state === "active";
      setIsAppActive(active);
      if (!active) queryClient.removeQueries({ queryKey: ["confirmation-code", bookingId] });
    });
    return () => {
      subscription.remove();
      queryClient.removeQueries({ queryKey: ["confirmation-code", bookingId] });
    };
  }, [bookingId, queryClient]);

  return useQuery({
    queryKey: ["confirmation-code", bookingId],
    queryFn: () => api.getConfirmationCode(bookingId),
    enabled: !!bookingId && enabled && isAppActive,
    retry: false,
    gcTime: 0,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
};

/**
 * Crear reserva. La acción es explícita del usuario y no se reintenta
 * ni se encola offline (06-app-movil.md): un fallo se muestra y el
 * usuario decide si reintenta.
 */
export const useCreateBooking = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createBooking,
    retry: false,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
    },
  });
};

/**
 * Confirmar el OTP del proveedor. La firma del cliente usa
 * `useSignCompletion` y permanece separada; no se reintenta sola.
 */
export const useConfirmCompletion = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.confirmCompletion>[0]) => runOnlineAction(() => api.confirmCompletion(input)),
    retry: false,
    networkMode: "always",
    onSuccess: (_result, input) => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
      qc.invalidateQueries({ queryKey: ["booking", input.bookingId] });
      qc.invalidateQueries({ queryKey: ["confirmation-code", input.bookingId] });
      qc.invalidateQueries({ queryKey: ["maestro-visits"] });
    },
  });
};

export const useRequestNewOtp = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.requestVisitCompletion>[0]) => runOnlineAction(() => api.requestVisitCompletion(input)),
    retry: false,
    networkMode: "always",
    onSuccess: (_result, input) => {
      qc.invalidateQueries({ queryKey: ["booking", input.bookingId] });
      qc.invalidateQueries({ queryKey: ["confirmation-code", input.bookingId] });
      qc.invalidateQueries({ queryKey: ["maestro-visits"] });
    },
  });
};

export const useSignCompletion = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.signCompletion>[0]) => runOnlineAction(() => api.signCompletion(input)),
    retry: false,
    networkMode: "always",
    onSuccess: (b) => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
      qc.invalidateQueries({ queryKey: ["booking", b.id] });
    },
  });
};

/**
 * Cancelar la reserva (cliente o maestro). Bloqueada offline como en OBS-70
 * y sin reintento automático: el usuario reintenta con la misma key del intento.
 */
export const useCancelBooking = () => {
  const qc = useQueryClient();
  const invalidate = (bookingId: string) => {
    qc.invalidateQueries({ queryKey: ["bookings"] });
    qc.invalidateQueries({ queryKey: ["booking", bookingId] });
    qc.invalidateQueries({ queryKey: ["maestro-visits"] });
    qc.invalidateQueries({ queryKey: ["job-requests"] });
    qc.invalidateQueries({ queryKey: ["booking-permissions"] });
  };
  return {
    invalidate,
    ...useMutation({
      mutationFn: (input: api.CancelBookingInput) => runOnlineAction(() => api.cancelBooking(input)),
      retry: false,
      networkMode: "always",
      onSuccess: (_result, input) => invalidate(input.bookingId),
    }),
  };
};

/** Reseña existente de una reserva (null si aún no hay). */
export const useBookingReview = (bookingId: string) =>
  useQuery({
    queryKey: ["booking-review", bookingId],
    queryFn: () => api.getBookingReview(bookingId),
    enabled: !!bookingId,
  });

/**
 * Dejar reseña (cliente) tras una contratación completada. La validación real
 * —completada, confirmada y única por reserva— la hace la base (OBS-86);
 * offline-gated y sin reintento automático, como las demás acciones.
 */
export const useCreateReview = (providerId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: api.CreateReviewInput) => runOnlineAction(() => api.createReview(input)),
    retry: false,
    networkMode: "always",
    onSuccess: (_result, input) => {
      qc.invalidateQueries({ queryKey: ["booking-review", input.bookingId] });
      qc.invalidateQueries({ queryKey: ["provider-profile", providerId] });
    },
  });
};
