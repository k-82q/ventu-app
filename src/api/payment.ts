/**
 * Checkout de pago (OBS-56). El monto nunca se acepta del cliente: lo
 * calcula `create_payment_checkout` server-side. Esta capa solo inicia el
 * cobro y confirma el token que vuelve de Webpay — nunca decide por sí sola
 * que un pago fue exitoso (R-02).
 */

import { invokeCommand } from "@/lib/commands";

export interface PspOrder {
  url: string;
  token: string;
}

export interface StartCheckoutResult {
  paymentId: string;
  bookingId: string;
  status: string;
  amountClp: number;
  pspOrder: PspOrder;
}

export async function startCheckout(bookingId: string): Promise<StartCheckoutResult> {
  const result = await invokeCommand("payment-checkout", { bookingId });
  return result as unknown as StartCheckoutResult;
}

export interface CommitCheckoutResult {
  paymentId: string;
  bookingId: string;
  status: string;
  grossAmount: number;
}

/** Confirma contra el backend el token que volvió de `webpay-return`. */
export async function commitCheckout(input: { paymentId: string; token: string }): Promise<CommitCheckoutResult> {
  const result = await invokeCommand("payment-checkout", {
    action: "commit",
    paymentId: input.paymentId,
    token: input.token,
  });
  return result as unknown as CommitCheckoutResult;
}
