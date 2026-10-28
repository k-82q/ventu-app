// Copy por tipo de notificación. Separado de templates.ts solo por tamaño
// (prohibición 8) — estos mapas no tienen lógica, son literales.

export const STATUS_COPY: Record<string, [string, string]> = {
  requested: ["Nueva solicitud de servicio", "Tienes una nueva solicitud de servicio."],
  accepted: ["Solicitud aceptada", "Tu solicitud fue aceptada."],
  in_progress: ["Servicio en curso", "El servicio de tu reserva comenzó."],
  completion_requested: [
    "Confirmación pendiente",
    "Tu maestro solicitó confirmar el término del servicio.",
  ],
  completed: ["Servicio confirmado", "El servicio fue confirmado."],
  rejected: ["Reserva rechazada", "La solicitud de reserva fue rechazada."],
  cancelled: ["Reserva cancelada", "La reserva fue cancelada."],
};

export const PAYMENT_COPY: Record<string, [string, string]> = {
  confirmed: ["Pago confirmado", "Tu pago fue confirmado."],
  failed: ["Pago no confirmado", "No pudimos confirmar tu pago."],
  refunded: ["Pago reembolsado", "Tu pago fue reembolsado."],
  released: ["Pago liberado", "El pago del servicio fue liberado."],
};
export const PAYMENT_TEMPLATE_KEYS: Record<string, keyof typeof PAYMENT_COPY> = {
  "payment.confirmed": "confirmed",
  "payment.failed": "failed",
  "payment.refunded": "refunded",
  "payment.released": "released",
};

export const REFUND_COPY: Record<string, [string, string]> = {
  unknown: ["Reembolso requiere conciliación", "Un reembolso de pago requiere revisión operativa antes de reintentarse."],
};

export const CONFIRMATION_TEMPLATE_KEYS: Record<
  string,
  "confirmed" | "expired" | "locked"
> = {
  "service_confirmation.confirmed": "confirmed",
  "service_confirmation.expired": "expired",
  "service_confirmation.locked": "locked",
};

export const SUPPORT_COPY: Record<string, [string, string]> = {
  case_created: ["Caso de soporte creado", "Se creó un caso de soporte para tu reserva."],
  responded: ["Respuesta de soporte", "Tu caso de soporte tiene una nueva respuesta."],
  resolved: ["Caso de soporte resuelto", "Tu caso de soporte fue resuelto."],
};
export const SUPPORT_TEMPLATE_KEYS: Record<string, keyof typeof SUPPORT_COPY> = {
  "support.case_created": "case_created",
  "support.responded": "responded",
  "support.resolved": "resolved",
};
