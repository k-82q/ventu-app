import {
  CONFIRMATION_TEMPLATE_KEYS,
  PAYMENT_COPY,
  PAYMENT_TEMPLATE_KEYS,
  REFUND_COPY,
  STATUS_COPY,
  SUPPORT_COPY,
  SUPPORT_TEMPLATE_KEYS,
} from "./template-copy.ts";
import { bookingLink, confirmationPayload, isoDate, uuid } from "./template-validation.ts";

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
type ReconciliationPayload = { report_id?: unknown; divergence_count?: unknown };
type RefundPayload = { payment_id?: unknown; refund_id?: unknown };

export type NotificationChannel = "in_app" | "email" | "push";

export type NotificationTemplate = {
  kind: "booking" | "system";
  title: string;
  body: string;
  /** Sin pantalla de destino todavía (p. ej. alertas de operaciones sin UI admin). */
  deeplink?: string;
};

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

// OBS-76: alerta de divergencia de conciliación. Sin UI admin todavía
// (deeplink ausente a propósito); kind "system" la separa de las
// notificaciones de reserva.
export function renderReconciliationTemplate(
  templateKey: string,
  payload: ReconciliationPayload,
): NotificationTemplate {
  if (templateKey !== "payment_reconciliation.divergence") {
    throw new Error("UNKNOWN_TEMPLATE");
  }
  if (
    typeof payload.report_id !== "string" ||
    typeof payload.divergence_count !== "number"
  ) {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  return {
    kind: "system",
    title: "Divergencias de conciliación de pagos",
    body: `El reporte ${payload.report_id} encontró ${payload.divergence_count} divergencia(s) contra el PSP.`,
  };
}

export function renderRefundReconciliationTemplate(
  templateKey: string,
  payload: RefundPayload,
): NotificationTemplate {
  if (templateKey !== "payment.refund_unknown" || typeof payload.payment_id !== "string" || typeof payload.refund_id !== "string") {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  const [title, body] = REFUND_COPY.unknown;
  return { kind: "system", title, body };
}

// Claves que el worker puede efectivamente emitir. booking.reminder,
// payment.* y support.* ya tienen renderer (arriba) pero ningún productor
// las encola todavía — quedan fuera a propósito hasta que exista uno.
// payment_reconciliation.divergence y support.case_created tienen productores
// reales y deben quedar habilitadas.
export function isEmittableTemplate(templateKey: string): boolean {
  return templateKey === "booking.status_changed" ||
    templateKey === "service_confirmation.requested" ||
    templateKey === "payment_reconciliation.divergence" ||
    templateKey === "support.case_created" ||
    templateKey === "payment.refund_unknown";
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
  if (templateKey.startsWith("payment_reconciliation.")) {
    return renderReconciliationTemplate(templateKey, payload);
  }
  if (templateKey === "payment.refund_unknown") return renderRefundReconciliationTemplate(templateKey, payload);
  if (templateKey.startsWith("payment.")) return renderPaymentTemplate(templateKey, payload);
  if (templateKey.startsWith("support.")) return renderSupportTemplate(templateKey, payload);
  return renderBookingTemplate(templateKey, payload);
}
