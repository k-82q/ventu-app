type BookingPayload = { booking_id?: unknown; to_status?: unknown };
type ServiceConfirmationPayload = {
  booking_id?: unknown;
  confirmation_id?: unknown;
  code?: unknown;
  expires_at?: unknown;
};
type ReminderPayload = {
  booking_id?: unknown;
  scheduled_at?: unknown;
  slot_label?: unknown;
};
type PaymentPayload = {
  booking_id?: unknown;
  payment_id?: unknown;
  status?: unknown;
};
type ConfirmationStatePayload = {
  booking_id?: unknown;
  confirmation_id?: unknown;
  expires_at?: unknown;
};
type SupportPayload = {
  case_id?: unknown;
  booking_id?: unknown;
  status?: unknown;
};

export type NotificationChannel = "in_app" | "email" | "push";

export type NotificationTemplate = {
  kind: "booking";
  title: string;
  body: string;
  deeplink: string;
};

const STATUS_COPY: Record<string, [string, string]> = {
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function bookingLink(bookingId: unknown): string {
  if (typeof bookingId !== "string" || !UUID.test(bookingId)) {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  return `/reserva/${bookingId}`;
}

function uuid(value: unknown): string {
  if (typeof value !== "string" || !UUID.test(value)) {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  return value;
}

function isoDate(value: unknown): string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  return value;
}

function confirmationPayload(payload: ServiceConfirmationPayload) {
  if (
    typeof payload.confirmation_id !== "string" ||
    !UUID.test(payload.confirmation_id) ||
    typeof payload.expires_at !== "string" ||
    !Number.isFinite(Date.parse(payload.expires_at))
  ) {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  return bookingLink(payload.booking_id);
}

export function renderBookingTemplate(
  templateKey: string,
  payload: BookingPayload,
): NotificationTemplate {
  if (templateKey !== "booking.status_changed") {
    throw new Error("UNKNOWN_TEMPLATE");
  }
  if (typeof payload.to_status !== "string") {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  const copy = STATUS_COPY[payload.to_status];
  if (!copy) throw new Error("INVALID_TEMPLATE_PAYLOAD");
  return {
    kind: "booking",
    title: copy[0],
    body: copy[1],
    deeplink: bookingLink(payload.booking_id),
  };
}

export function renderServiceConfirmationByChannel(
  channel: NotificationChannel,
  payload: ServiceConfirmationPayload,
): NotificationTemplate {
  const deeplink = bookingLink(payload.booking_id);
  confirmationPayload(payload);
  if (channel === "in_app") {
    if (
      typeof payload.code !== "string" ||
      !/^\d{6}$/.test(payload.code) ||
      Date.parse(String(payload.expires_at)) <= Date.now()
    ) {
      throw new Error("INVALID_TEMPLATE_PAYLOAD");
    }
    return {
      kind: "booking",
      title: "Código de confirmación",
      body: `Comparte este código con tu maestro al terminar el servicio: ${payload.code}`,
      deeplink,
    };
  }
  if (Object.prototype.hasOwnProperty.call(payload, "code")) {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  return {
    kind: "booking",
    title: "Confirmación pendiente",
    body: "Tienes una confirmación pendiente. Abre la app para continuar.",
    deeplink,
  };
}

export function renderServiceConfirmationTemplate(
  templateKey: string,
  payload: ServiceConfirmationPayload,
): NotificationTemplate {
  if (templateKey !== "service_confirmation.requested") throw new Error("UNKNOWN_TEMPLATE");
  return renderServiceConfirmationByChannel("in_app", payload);
}

export function renderReminderTemplate(
  templateKey: string,
  payload: ReminderPayload,
): NotificationTemplate {
  if (templateKey !== "booking.reminder") throw new Error("UNKNOWN_TEMPLATE");
  const bookingId = uuid(payload.booking_id);
  isoDate(payload.scheduled_at);
  if (typeof payload.slot_label !== "string" || !payload.slot_label.trim()) {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  return {
    kind: "booking",
    title: "Recordatorio de servicio",
    body: `Recuerda tu servicio el ${payload.slot_label}.`,
    deeplink: bookingLink(bookingId),
  };
}

const PAYMENT_COPY: Record<string, [string, string]> = {
  confirmed: ["Pago confirmado", "Tu pago fue confirmado."],
  failed: ["Pago no confirmado", "No pudimos confirmar tu pago."],
  refunded: ["Pago reembolsado", "Tu pago fue reembolsado."],
  released: ["Pago liberado", "El pago del servicio fue liberado."],
};
const PAYMENT_TEMPLATE_KEYS: Record<string, keyof typeof PAYMENT_COPY> = {
  "payment.confirmed": "confirmed",
  "payment.failed": "failed",
  "payment.refunded": "refunded",
  "payment.released": "released",
};

export function renderPaymentTemplate(
  templateKey: string,
  payload: PaymentPayload,
): NotificationTemplate {
  const expected = PAYMENT_TEMPLATE_KEYS[templateKey];
  if (!expected || !PAYMENT_COPY[expected]) throw new Error("UNKNOWN_TEMPLATE");
  const bookingId = uuid(payload.booking_id);
  uuid(payload.payment_id);
  if (payload.status !== expected) throw new Error("INVALID_TEMPLATE_PAYLOAD");
  const [title, body] = PAYMENT_COPY[expected];
  return { kind: "booking", title, body, deeplink: bookingLink(bookingId) };
}

const CONFIRMATION_TEMPLATE_KEYS: Record<
  string,
  "confirmed" | "expired" | "locked"
> = {
  "service_confirmation.confirmed": "confirmed",
  "service_confirmation.expired": "expired",
  "service_confirmation.locked": "locked",
};

export function renderConfirmationState(
  templateKey: string,
  payload: ConfirmationStatePayload,
): NotificationTemplate {
  const state = CONFIRMATION_TEMPLATE_KEYS[templateKey];
  if (state !== "confirmed" && state !== "expired" && state !== "locked") {
    throw new Error("UNKNOWN_TEMPLATE");
  }
  const bookingId = uuid(payload.booking_id);
  uuid(payload.confirmation_id);
  if (state !== "confirmed") isoDate(payload.expires_at);
  return {
    kind: "booking",
    title: state === "confirmed" ? "Servicio confirmado" : "Confirmación no disponible",
    body: state === "confirmed"
      ? "La confirmación del servicio fue registrada."
      : "El código expiró o quedó bloqueado. Solicita una nueva confirmación.",
    deeplink: bookingLink(bookingId),
  };
}

const SUPPORT_COPY: Record<string, [string, string]> = {
  case_created: ["Caso de soporte creado", "Se creó un caso de soporte para tu reserva."],
  responded: ["Respuesta de soporte", "Tu caso de soporte tiene una nueva respuesta."],
  resolved: ["Caso de soporte resuelto", "Tu caso de soporte fue resuelto."],
};
const SUPPORT_TEMPLATE_KEYS: Record<string, keyof typeof SUPPORT_COPY> = {
  "support.case_created": "case_created",
  "support.responded": "responded",
  "support.resolved": "resolved",
};

export function renderSupportTemplate(
  templateKey: string,
  payload: SupportPayload,
): NotificationTemplate {
  const state = SUPPORT_TEMPLATE_KEYS[templateKey];
  if (!state || !SUPPORT_COPY[state]) throw new Error("UNKNOWN_TEMPLATE");
  const bookingId = uuid(payload.booking_id);
  uuid(payload.case_id);
  if (payload.status !== state) throw new Error("INVALID_TEMPLATE_PAYLOAD");
  const [title, body] = SUPPORT_COPY[state];
  return { kind: "booking", title, body, deeplink: bookingLink(bookingId) };
}

export function isEmittableTemplate(templateKey: string): boolean {
  return templateKey === "booking.status_changed" ||
    templateKey === "service_confirmation.requested";
}

export function renderTemplate(
  templateKey: string,
  payload: Record<string, unknown>,
  channel: NotificationChannel = "in_app",
): NotificationTemplate {
  if (templateKey.startsWith("service_confirmation.")) {
    return templateKey === "service_confirmation.requested"
      ? renderServiceConfirmationByChannel(channel, payload)
      : renderConfirmationState(templateKey, payload);
  }
  if (templateKey === "booking.reminder") return renderReminderTemplate(templateKey, payload);
  if (templateKey.startsWith("payment.")) return renderPaymentTemplate(templateKey, payload);
  if (templateKey.startsWith("support.")) return renderSupportTemplate(templateKey, payload);
  return renderBookingTemplate(templateKey, payload);
}
