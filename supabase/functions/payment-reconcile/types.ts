export type PaymentStatus =
  | "not_started"
  | "pending"
  | "authorized_or_held"
  | "paid"
  | "release_pending"
  | "released"
  | "failed"
  | "cancelled"
  | "refund_pending"
  | "refunded";

export type CandidatePayment = {
  id: string;
  pspToken: string;
  status: PaymentStatus;
  amountClp: number;
};

export type DivergenceKind = "status_mismatch" | "amount_mismatch" | "psp_not_found";

export type PspStatusResult = { status: string; amountClp: number } | null;

export type ReconciliationItem = {
  paymentId: string;
  divergenceKind: DivergenceKind;
  localStatus: PaymentStatus;
  localAmountClp: number;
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
