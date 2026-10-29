import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as api from "@/api/client";
import { runOnlineAction } from "@/lib/network";

/** Inicia el checkout: la reserva pasa a payment_status 'pending'. */
export const useStartCheckout = () => useMutation({
  mutationFn: (input: Parameters<typeof api.startCheckout>[0]) => runOnlineAction(() => api.startCheckout(input)),
  retry: false,
  networkMode: "always",
});

/**
 * Confirma contra el backend el token que volvió de `webpay-return`. Nunca
 * se reintenta sola: un fallo lo decide el cliente (06-app-movil.md).
 */
export const useCommitCheckout = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.commitCheckout>[0]) => runOnlineAction(() => api.commitCheckout(input)),
    retry: false,
    networkMode: "always",
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
      qc.invalidateQueries({ queryKey: ["booking", result.bookingId] });
    },
  });
};
