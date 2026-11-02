/**
 * Reglas de UI de la cancelación. No calcula montos ni ventanas: eso lo
 * decide `booking-cancel` y la UI solo muestra lo que devuelve.
 */

import type { BookingStatus, PaymentStatus } from "@/api/types";

export const CANCEL_REASON_MAX = 500;

export type CancelAttempt = { idempotencyKey: string; reason: string };
export type CancelErrorOutcome = "support" | "refresh" | "message";

/** Igual que el backend: mínimo tras `trim()`, máximo sobre el texto sin recortar. */
export function cancelReasonError(reason: string): "empty" | "too_long" | undefined {
  if (reason.trim().length < 1) return "empty";
  if (reason.length > CANCEL_REASON_MAX) return "too_long";
  return undefined;
}

/** Una key por intento; el backend la amarra al motivo recortado. */
export function cancelAttempt(previous: CancelAttempt | undefined, reason: string, newKey: () => string): CancelAttempt {
  if (previous && previous.reason.trim() === reason.trim()) return previous;
  return { idempotencyKey: newKey(), reason };
}

const OFFERED: readonly BookingStatus[] = ["requested", "accepted", "in_progress"];

export function canOfferCancel(status: BookingStatus): boolean {
  return OFFERED.includes(status);
}

export function cancelErrorOutcome(code: string | undefined): CancelErrorOutcome {
  if (code === "CANCELLATION_REQUIRES_SUPPORT") return "support";
  if (code === "BOOKING_ALREADY_CANCELLED" || code === "BOOKING_STATE_CONFLICT") return "refresh";
  return "message";
}

const PAYMENT_REVIEW = "No pudimos cancelar automáticamente por el estado del pago. Abre un caso para revisarlo.";
const POLICY_UNAVAILABLE = "La cancelación en línea no está disponible por ahora. Intenta más tarde o abre un caso.";

export const CANCEL_ERROR_MESSAGE: Record<string, string> = {
  CANCELLATION_REQUIRES_SUPPORT: "No se puede cancelar automáticamente. Abre un caso y te ayudamos.",
  BOOKING_ALREADY_CANCELLED: "Esta reserva ya estaba cancelada.",
  BOOKING_STATE_CONFLICT: "La reserva cambió de estado. Revisa la información actualizada.",
  CANCELLATION_WINDOW_NOT_ALLOWED: "Ya no es posible cancelar esta reserva en línea. Si necesitas ayuda, abre un caso.",
  PAYMENT_NOT_REFUNDABLE: PAYMENT_REVIEW,
  REFUND_AMOUNT_EXCEEDS_AVAILABLE: PAYMENT_REVIEW,
  REFUND_RECONCILIATION_REQUIRED: PAYMENT_REVIEW,
  LEDGER_STATE_CONFLICT: PAYMENT_REVIEW,
  POLICY_NOT_CONFIGURED: POLICY_UNAVAILABLE,
  POLICY_INVALID: POLICY_UNAVAILABLE,
  IDEMPOTENCY_MISMATCH: "Hubo un conflicto con tu solicitud anterior. Cierra y vuelve a intentarlo.",
  FORBIDDEN: "No tienes permiso para cancelar esta reserva.",
  SUSPENDED_ACTOR: "Tu cuenta está suspendida.",
  BOOKING_NOT_FOUND: "No encontramos esta reserva.",
  UNAUTHENTICATED: "Tu sesión expiró. Inicia sesión de nuevo.",
  INVALID_INPUT: "Revisa el motivo e intenta de nuevo.",
  CANCELLATION_FAILED: "No pudimos cancelar la reserva. Intenta de nuevo.",
  offline: "Necesitas conexión para cancelar la reserva. No se canceló nada.",
  default: "No pudimos cancelar la reserva. Intenta de nuevo.",
};

export const CANCEL_REASON_ERROR = {
  empty: "Escribe el motivo de la cancelación.",
  too_long: `El motivo puede tener hasta ${CANCEL_REASON_MAX} caracteres.`,
} as const;

/** Nota bajo el estado de pago devuelto; nunca promete que el dinero ya volvió. */
export const CANCEL_RESULT_NOTE: Partial<Record<PaymentStatus, string>> = {
  refund_pending: "Solicitamos el reembolso. Aún no se ha devuelto el dinero; te avisaremos cuando se procese.",
  cancelled: "No se realizó ningún cobro.",
  refunded: "No quedaba saldo por reembolsar.",
};

export function cancelErrorCode(error: unknown): string | undefined {
  if (error instanceof Error && error.name === "OfflineActionError") return "offline";
  if (error && typeof error === "object" && "code" in error && typeof error.code === "string") return error.code;
  return undefined;
}

export function cancelErrorMessage(error: unknown): string {
  return CANCEL_ERROR_MESSAGE[cancelErrorCode(error) ?? "default"] ?? CANCEL_ERROR_MESSAGE.default;
}
