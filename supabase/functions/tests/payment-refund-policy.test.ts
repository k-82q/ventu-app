import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import {
  refundableAmount,
  validateRefundRequest,
  validateRefundResponse,
  type RefundRequestContext,
} from "../payment-refund/policy.ts";

const paid: RefundRequestContext = {
  paymentStatus: "paid",
  pspStatus: "CAPTURED",
  grossAmountClp: 50_000,
  successfulRefundedAmountClp: 10_000,
  blockingOperation: null,
};

Deno.test("calculates the remaining refundable CLP without allowing a negative balance", () => {
  assertEquals(refundableAmount(50_000, 10_000), 40_000);
  assertEquals(refundableAmount(50_000, 60_000), 0);
});

Deno.test("accepts a partial refund only within a captured payment balance", () => {
  assertEquals(validateRefundRequest({ ...paid, amountClp: 40_000, reason: "duplicate charge" }), {
    amountClp: 40_000,
    reason: "duplicate charge",
  });
});

Deno.test("rejects an empty reason, an unauthorized payment, and an over-refund", () => {
  assertThrows(() => validateRefundRequest({ ...paid, amountClp: 1, reason: "  " }), Error, "REFUND_REASON_REQUIRED");
  assertThrows(() => validateRefundRequest({ ...paid, paymentStatus: "pending", amountClp: 1, reason: "x" }), Error, "REFUND_PAYMENT_NOT_REFUNDABLE");
  assertThrows(() => validateRefundRequest({ ...paid, amountClp: 40_001, reason: "x" }), Error, "REFUND_AMOUNT_EXCEEDS_AVAILABLE");
});

Deno.test("blocks a second operation while the first outcome is unresolved", () => {
  assertThrows(() => validateRefundRequest({ ...paid, blockingOperation: "unknown", amountClp: 1, reason: "x" }), Error, "REFUND_RECONCILIATION_REQUIRED");
});

Deno.test("accepts only a successful Webpay refund response", () => {
  assertEquals(validateRefundResponse({ type: "NULLIFIED", response_code: 0, nullified_amount: 20_000 }, 20_000), "succeeded");
  assertEquals(validateRefundResponse({ type: "REVERSED" }, 20_000), "succeeded");
  assertThrows(() => validateRefundResponse({ type: "NULLIFIED", response_code: 12, nullified_amount: 20_000 }, 20_000), Error, "PSP_REFUND_REJECTED");
  assertThrows(() => validateRefundResponse({ type: "NULLIFIED", response_code: 0, nullified_amount: 19_999 }, 20_000), Error, "PSP_REFUND_AMOUNT_MISMATCH");
});
