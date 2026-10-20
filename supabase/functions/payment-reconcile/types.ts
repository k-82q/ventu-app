// Espeja `payment_ledger_status` (OBS-50, 20261012000100) — el enum real de
// `payments.status`. Distinto de `payment_status` (bookings.payment_status):
// no confundir los dos, son enums separados a propósito.
export type PaymentStatus =
  | "not_started"
  | "pending"
  | "authorized_or_held"
  | "paid"
  | "release_pending"
  | "released"
  | "failed"
  | "refunded"
  | "disputed";

export type CandidatePayment = {
  id: string;
  // El token real de Webpay vive en `payments.raw->>'token'` — `psp_reference`
  // es nuestro buy_order, Webpay no lo acepta en `status()` (ver
  // `record_payment_checkout_result`, 20261018235000, que lee `raw->>'token'`
  // para el mismo propósito).
  webpayToken: string;
  status: PaymentStatus;
  grossAmountClp: number;
};

export type DivergenceKind = "status_mismatch" | "amount_mismatch" | "psp_not_found";

export type PspStatusResult = { status: string; amountClp: number } | null;

export type ReconciliationItem = {
  paymentId: string;
  divergenceKind: DivergenceKind;
  localStatus: PaymentStatus;
  localGrossAmountClp: number;
  pspStatus: string | null;
  pspAmountClp: number | null;
};

export type ReconcileCounts = { checked: number; matched: number; divergences: number };

export type ReconcileStore = {
  createReport(periodStart: string, periodEnd: string): Promise<string>;
  listCandidatePayments(periodStart: string, periodEnd: string): Promise<CandidatePayment[]>;
  recordItem(reportId: string, item: ReconciliationItem): Promise<void>;
  finishReport(reportId: string, counts: ReconcileCounts): Promise<void>;
  failReport(reportId: string, errorCode: string): Promise<void>;
  enqueueDivergenceAlert(reportId: string, divergenceCount: number): Promise<void>;
};
