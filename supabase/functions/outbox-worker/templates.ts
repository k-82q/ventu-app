type BookingPayload = { booking_id?: unknown; to_status?: unknown };
type ServiceConfirmationPayload = { booking_id?: unknown; code?: unknown };

export type NotificationTemplate = {
  kind: "booking";
  title: string;
  body: string;
  deeplink: string;
};

const STATUS_COPY: Record<string, [string, string]> = {
  requested: [
    "Nueva solicitud de reserva",
    "Tienes una nueva solicitud de reserva.",
  ],
  accepted: ["Reserva aceptada", "Tu reserva fue aceptada."],
  in_progress: ["Servicio en curso", "El servicio de tu reserva comenzó."],
  completion_requested: [
    "Confirmación pendiente",
    "El maestro solicitó confirmar el servicio.",
  ],
  completed: ["Reserva completada", "Tu reserva fue completada."],
  rejected: ["Reserva rechazada", "La solicitud de reserva fue rechazada."],
  cancelled: ["Reserva cancelada", "La reserva fue cancelada."],
};

export function renderBookingTemplate(
  templateKey: string,
  payload: BookingPayload,
): NotificationTemplate {
  if (templateKey !== "booking.status_changed") {
    throw new Error("UNKNOWN_TEMPLATE");
  }
  if (
    typeof payload.booking_id !== "string" ||
    typeof payload.to_status !== "string"
  ) {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  const copy = STATUS_COPY[payload.to_status];
  if (!copy) throw new Error("INVALID_TEMPLATE_PAYLOAD");
  return {
    kind: "booking",
    title: copy[0],
    body: copy[1],
    deeplink: `/reserva/${payload.booking_id}`,
  };
}

export function renderServiceConfirmationTemplate(
  templateKey: string,
  payload: ServiceConfirmationPayload,
): NotificationTemplate {
  if (templateKey !== "service_confirmation.requested") {
    throw new Error("UNKNOWN_TEMPLATE");
  }
  if (
    typeof payload.booking_id !== "string" ||
    typeof payload.code !== "string"
  ) {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  return {
    kind: "booking",
    title: "Código de confirmación",
    body: `Comparte este código con tu maestro al terminar el servicio: ${payload.code}`,
    deeplink: `/reserva/${payload.booking_id}`,
  };
}

export function renderTemplate(
  templateKey: string,
  payload: Record<string, unknown>,
): NotificationTemplate {
  if (templateKey.startsWith("service_confirmation.")) {
    return renderServiceConfirmationTemplate(templateKey, payload);
  }
  return renderBookingTemplate(templateKey, payload);
}
