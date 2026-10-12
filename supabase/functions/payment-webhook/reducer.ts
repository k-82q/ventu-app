// OBS-60: converge payments.status a partir de los eventos del webhook. Puro y
// determinista para que cualquier orden de llegada produzca el mismo resultado.

export type PaymentLedgerStatus =
  | "not_started"
  | "pending"
  | "authorized_or_held"
  | "paid"
  | "release_pending"
  | "released"
  | "failed"
  | "refunded"
  | "disputed";

// Orden de ciclo de vida que el webhook puede observar y avanzar. release_pending
// y released son hitos que escribe el flujo de confirmación OTP (R-04); viven
// aquí solo como referencia de rango para que un reintento tardío del PSP nunca
// los degrade a un estado anterior.
const LIFECYCLE_RANK: Record<string, number> = {
  not_started: 0,
  pending: 1,
  authorized_or_held: 2,
  paid: 3,
  release_pending: 4,
  released: 5,
};

const TERMINAL_STATUSES = new Set<PaymentLedgerStatus>(["failed", "refunded", "disputed"]);

export function nextPaymentStatus(
  current: PaymentLedgerStatus,
  reported: PaymentLedgerStatus,
): PaymentLedgerStatus {
  if (TERMINAL_STATUSES.has(reported)) return reported;
  if (TERMINAL_STATUSES.has(current)) return current;
  return LIFECYCLE_RANK[reported] > LIFECYCLE_RANK[current] ? reported : current;
}
