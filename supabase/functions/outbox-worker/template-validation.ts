// Validadores compartidos por los renderers de templates.ts. Separado solo
// por tamaño (prohibición 8).

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function bookingLink(bookingId: unknown): string {
  if (typeof bookingId !== "string" || !UUID.test(bookingId)) {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  return `/reserva/${bookingId}`;
}

export function uuid(value: unknown): string {
  if (typeof value !== "string" || !UUID.test(value)) {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  return value;
}

export function isoDate(value: unknown): string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new Error("INVALID_TEMPLATE_PAYLOAD");
  }
  return value;
}

export function confirmationPayload(
  payload: { booking_id?: unknown; confirmation_id?: unknown; expires_at?: unknown },
): string {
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
