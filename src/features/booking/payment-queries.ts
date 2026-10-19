import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as api from "@/api/client";

/** Inicia el checkout: la reserva pasa a payment_status 'pending'. */
export const useStartCheckout = () => useMutation({ mutationFn: api.startCheckout, retry: false });

/**
 * Confirma contra el backend el token que volvió de `webpay-return`. Nunca
 * se reintenta sola: un fallo lo decide el cliente (06-app-movil.md).
 */
export const useCommitCheckout = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.commitCheckout,
    retry: false,
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
      qc.invalidateQueries({ queryKey: ["booking", result.bookingId] });
    },
  });
};
