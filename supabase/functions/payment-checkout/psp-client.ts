// OBS-55: abstracción inyectable sobre el PSP. ADR-002 (merchant of record):
// Ventu es el único comercio frente a Mercado Pago, sin Split ni OAuth de
// vendedor, así que createOrder() solo necesita el monto ya calculado y
// validado en DB (`create_payment_checkout`) y el id del pago para que el
// PSP tenga su propia referencia.
//
// TODO(OBS-55): el sandbox de Mercado Pago todavía no está validado (acción
// pendiente, fuera de esta historia). Reemplazar este stub por la
// integración real contra la API de "preferences"
// (POST /checkout/preferences), que devuelve `id` (orden) e `init_point`
// (URL de checkout) — esta interfaz ya calza con esa forma para que el
// resto de payment-checkout no cambie cuando llegue el cliente real.

export type PspOrder = {
  orderId: string;
  checkoutUrl: string;
};

export type PspClient = {
  createOrder(input: { paymentId: string; amountClp: number }): Promise<PspOrder>;
};

export const stubPspClient: PspClient = {
  createOrder({ paymentId, amountClp }) {
    return Promise.resolve({
      orderId: `stub-${paymentId}`,
      checkoutUrl: `https://sandbox.mercadopago.cl/checkout/stub/${paymentId}?amount=${amountClp}`,
    });
  },
};
