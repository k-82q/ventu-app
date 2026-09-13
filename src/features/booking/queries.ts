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
 * Firmar la conformidad y liberar el pago en custodia. Igual que crear
 * la reserva, la acción es explícita del usuario y no se reintenta sola:
 * un fallo se muestra y el cliente decide (06-app-movil.md).
 */
export const useConfirmCompletion = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.confirmCompletion,
    retry: false,
    onSuccess: (b) => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
      qc.invalidateQueries({ queryKey: ["booking", b.id] });
    },
  });
};
