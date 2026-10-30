export type CancellationPolicy = {
  version: string;
  providerRefund: "full";
  legalShortWindowEnabled: boolean;
  legalDisclosureVersion: string;
  clientWindows: Array<{
    minimumHoursBeforeService: number;
    refundPercent: number;
    rounding: "floor" | "ceil" | "nearest";
  }>;
};

export type CancellationBooking = {
  id: string;
  clientId: string;
  providerId: string;
  status:
    | "requested"
    | "accepted"
    | "in_progress"
    | "completion_requested"
    | "completed"
    | "rejected"
    | "cancelled";
  paymentStatus: string;
  confirmationStatus: string;
  scheduledAt: string;
  grossAmountClp: number | null;
  successfulRefundedAmountClp?: number | null;
  holdActive: boolean;
};

export type CancellationDecision = {
  actor: "client" | "provider";
  refundAmountClp: number;
  policyVersion: string;
};

function fail(code: string): never {
  throw new Error(code);
}

function refundAmount(
  gross: number,
  percent: number,
  rounding: "floor" | "ceil" | "nearest",
): number {
  const value = gross * percent / 100;
  return rounding === "floor"
    ? Math.floor(value)
    : rounding === "ceil"
    ? Math.ceil(value)
    : Math.round(value);
}

function validatePolicy(policy: CancellationPolicy | null): CancellationPolicy {
  if (
    !policy || !policy.version || policy.providerRefund !== "full" ||
    !Array.isArray(policy.clientWindows)
  ) fail("POLICY_NOT_CONFIGURED");
  if (
    policy.clientWindows.some((window) =>
      !Number.isFinite(window.minimumHoursBeforeService) ||
      window.minimumHoursBeforeService < 0 ||
      !Number.isInteger(window.refundPercent) || window.refundPercent < 0 ||
      window.refundPercent > 100 ||
      !["floor", "ceil", "nearest"].includes(window.rounding)
    )
  ) fail("POLICY_INVALID");
  if (
    policy.clientWindows.some((window) => window.refundPercent < 100) &&
    (policy.legalShortWindowEnabled !== true ||
      !policy.legalDisclosureVersion?.trim())
  ) fail("POLICY_NOT_CONFIGURED");
  return policy;
}

export function evaluateCancellation(
  booking: CancellationBooking,
  actorId: string,
  configuredPolicy: CancellationPolicy | null,
  now = new Date(),
): CancellationDecision {
  const actor = actorId === booking.clientId
    ? "client"
    : actorId === booking.providerId
    ? "provider"
    : fail("BOOKING_FORBIDDEN");
  if (
    booking.holdActive ||
    ["pending", "blocked_by_case"].includes(booking.confirmationStatus)
  ) fail("CANCELLATION_REQUIRES_SUPPORT");
  if (booking.status === "in_progress") {
    fail("CANCELLATION_REQUIRES_SUPPORT");
  }
  if (!["requested", "accepted"].includes(booking.status)) {
    fail(
      booking.status === "cancelled"
        ? "BOOKING_ALREADY_CANCELLED"
        : "BOOKING_STATE_CONFLICT",
    );
  }
  if (booking.paymentStatus === "not_started") {
    return {
      actor,
      refundAmountClp: 0,
      policyVersion: configuredPolicy?.version ?? "no-financial-policy",
    };
  }
  if (
    booking.paymentStatus !== "paid" || booking.grossAmountClp === null ||
    !Number.isSafeInteger(booking.grossAmountClp) || booking.grossAmountClp < 0
  ) fail("PAYMENT_NOT_REFUNDABLE");

  const previousRefunded = booking.successfulRefundedAmountClp ?? 0;
  if (!Number.isSafeInteger(previousRefunded) || previousRefunded < 0) {
    fail("REFUND_STATE_INVALID");
  }
  const refundableBalance = Math.max(
    0,
    booking.grossAmountClp - previousRefunded,
  );
  const policy = validatePolicy(configuredPolicy);
  if (booking.status === "requested") {
    return {
      actor,
      refundAmountClp: refundableBalance,
      policyVersion: policy.version,
    };
  }

  if (actor === "provider") {
    return {
      actor,
      refundAmountClp: refundableBalance,
      policyVersion: policy.version,
    };
  }
  const hoursBefore =
    (new Date(booking.scheduledAt).getTime() - now.getTime()) / 3_600_000;
  const window =
    policy.clientWindows.filter((candidate) =>
      candidate.minimumHoursBeforeService <= hoursBefore
    ).sort((a, b) =>
      b.minimumHoursBeforeService - a.minimumHoursBeforeService
    )[0];
  if (!window) fail("CANCELLATION_WINDOW_NOT_ALLOWED");
  return {
    actor,
    refundAmountClp: refundAmount(
      refundableBalance,
      window.refundPercent,
      window.rounding,
    ),
    policyVersion: policy.version,
  };
}

export function loadCancellationPolicy(): CancellationPolicy | null {
  const environment = Deno.env.get("WEBPAY_ENVIRONMENT")?.toLowerCase();
  // No default environment or implicit enablement: PO-03 must be activated deliberately.
  if (
    (environment !== "integration" && environment !== "test") ||
    Deno.env.get("OBS68_CANCELLATION_POLICY_ENABLED") !== "true"
  ) {
    return null;
  }
  const raw = Deno.env.get("OBS68_CANCELLATION_POLICY_JSON");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CancellationPolicy;
  } catch {
    throw new Error("POLICY_INVALID");
  }
}
