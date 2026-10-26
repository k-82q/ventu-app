import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/api/client";

export const useBookings = () =>
  useQuery({ queryKey: ["bookings"], queryFn: api.getBookings });

export const useBooking = (id: string) =>
  useQuery({
    queryKey: ["booking", id],
    queryFn: () => api.getBooking(id),
    enabled: !!id,
  });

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
    mutationFn: api.confirmCompletion,
    retry: false,
    onSuccess: (_result, input) => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
      qc.invalidateQueries({ queryKey: ["booking", input.bookingId] });
      qc.invalidateQueries({ queryKey: ["maestro-visits"] });
    },
  });
};

export const useRequestNewOtp = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.requestVisitCompletion,
    retry: false,
    onSuccess: (_result, input) => {
      qc.invalidateQueries({ queryKey: ["booking", input.bookingId] });
      qc.invalidateQueries({ queryKey: ["maestro-visits"] });
    },
  });
};

export const useSignCompletion = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.signCompletion,
    retry: false,
    onSuccess: (b) => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
      qc.invalidateQueries({ queryKey: ["booking", b.id] });
    },
  });
};
