export type RefundOperationStatus = "pending" | "processing" | "succeeded" | "failed" | "unknown";

export type RefundRequestContext = {
  paymentStatus: string;
  pspStatus: string;
  grossAmountClp: number;
  successfulRefundedAmountClp: number;
  blockingOperation: RefundOperationStatus | null;
  amountClp?: number;
  reason?: string;
};

export type RefundResponseStatus = "succeeded";

export function refundableAmount(grossAmountClp: number, successfulRefundedAmountClp: number): number {
  return Math.max(0, grossAmountClp - successfulRefundedAmountClp);
}

export function validateRefundRequest(context: RefundRequestContext): { amountClp: number; reason: string } {
  const reason = context.reason?.trim() ?? "";
  const amountClp = context.amountClp;
  if (!reason) throw new Error("REFUND_REASON_REQUIRED");
  if (amountClp === undefined || !Number.isSafeInteger(amountClp) || amountClp <= 0) {
    throw new Error("REFUND_AMOUNT_INVALID");
  }
  if (context.blockingOperation) throw new Error("REFUND_RECONCILIATION_REQUIRED");
  if (context.paymentStatus !== "paid" || !["AUTHORIZED", "CAPTURED", "PARTIALLY_NULLIFIED"].includes(context.pspStatus)) {
    throw new Error("REFUND_PAYMENT_NOT_REFUNDABLE");
  }
  if (amountClp > refundableAmount(context.grossAmountClp, context.successfulRefundedAmountClp)) {
    throw new Error("REFUND_AMOUNT_EXCEEDS_AVAILABLE");
  }
  return { amountClp, reason };
}

export function validateRefundResponse(response: Record<string, unknown>, requestedAmountClp: number): RefundResponseStatus {
  if (response.type === "REVERSED") return "succeeded";
  if (response.type !== "NULLIFIED" || response.response_code !== 0) throw new Error("PSP_REFUND_REJECTED");
  if (response.nullified_amount !== requestedAmountClp) throw new Error("PSP_REFUND_AMOUNT_MISMATCH");
  return "succeeded";
}

export function validateRefundRecovery(status: string, balanceBefore: number | null, balanceAfter: number | null, amountClp: number): Record<string, unknown> {
  if (!["NULLIFIED", "PARTIALLY_NULLIFIED"].includes(status) || balanceBefore === null || balanceAfter === null || balanceBefore - balanceAfter !== amountClp) {
    throw new Error("REFUND_RECONCILIATION_REQUIRED");
  }
  return { type: "NULLIFIED", response_code: 0, nullified_amount: amountClp, psp_status: status, recovery: true };
}
