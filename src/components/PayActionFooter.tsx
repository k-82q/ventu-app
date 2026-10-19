/**
 * Barra inferior para iniciar el pago de una reserva (OBS-56). El monto
 * mostrado solo informa: el backend es la única autoridad sobre cuánto se
 * cobra (R-02).
 */

import React from "react";
import { Alert as VAlert, Button } from "@/theme/components.native";
import { StickyFooter } from "./StickyFooter";

export function PayActionFooter({
  amountClp,
  pending,
  error,
  onPay,
}: {
  amountClp: number;
  pending: boolean;
  error?: string;
  onPay: () => void;
}) {
  return (
    <StickyFooter>
      {error ? (
        <VAlert tone="destructive" title="No pudimos completar el pago">
          {error}
        </VAlert>
      ) : null}
      <Button variant="primary" size="lg" loading={pending} onPress={onPay}>
        {`Pagar $${amountClp.toLocaleString("es-CL")}`}
      </Button>
    </StickyFooter>
  );
}
