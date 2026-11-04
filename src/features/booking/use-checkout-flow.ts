/**
 * Orquesta el checkout móvil: abre Webpay en el navegador del sistema y,
 * al volver por el deep link, confirma el token contra el backend. Volver
 * del navegador NUNCA es por sí solo una confirmación de pago (R-02) — solo
 * dispara la llamada a `commit`, cuyo resultado es la única fuente de verdad.
 */

import { useState } from "react";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { useStartCheckout, useCommitCheckout } from "./payment-queries";
import { checkoutReturn } from "./checkout-return";
import type { PaymentStatus } from "@/api/types";

const GENERIC_ERROR = "No pudimos iniciar el pago. Intenta de nuevo.";
const INCOMPLETE_ERROR = "No completaste el pago. Puedes intentarlo de nuevo.";

export function useCheckoutFlow() {
  const start = useStartCheckout();
  const commit = useCommitCheckout();
  const [error, setError] = useState<string>();

  const pay = async (bookingId: string): Promise<void> => {
    setError(undefined);
    try {
      const checkout = await start.mutateAsync(bookingId);
      const returnUrl = Linking.createURL("pago/retorno");
      const session = await WebBrowser.openAuthSessionAsync(checkout.pspOrder.url, returnUrl);

      if (session.type !== "success" || !session.url) {
        setError(INCOMPLETE_ERROR);
        return;
      }
      const decision = checkoutReturn(Linking.parse(session.url).queryParams);
      if (decision.kind !== "commit") {
        setError(INCOMPLETE_ERROR);
        return;
      }
      const result = await commit.mutateAsync({ paymentId: checkout.paymentId, token: decision.token });
      if (result.status !== ("paid" satisfies PaymentStatus)) setError(INCOMPLETE_ERROR);
    } catch (err) {
      setError(err instanceof Error ? err.message : GENERIC_ERROR);
    }
  };

  return { pay, pending: start.isPending || commit.isPending, error };
}
