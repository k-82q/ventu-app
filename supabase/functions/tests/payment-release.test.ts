import { createPaymentReleaseHandler } from "../payment-release/index.ts";

function assertEquals(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

const BOOKING_ID = "84000000-0000-4000-8000-000000000001";
const PAYMENT_ID = "84000000-0000-4000-8000-000000000002";
const PROVIDER_ID = "84000000-0000-4000-8000-000000000003";

function request(body: unknown, key = "release-key") {
  return new Request("http://localhost/payment-release", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": key },
    body: JSON.stringify(body),
  });
}

const input = { bookingId: BOOKING_ID, paymentId: PAYMENT_ID, providerId: PROVIDER_ID, amountClp: 44000 };

Deno.test("rejects an unauthenticated release preparation", async () => {
  const handler = createPaymentReleaseHandler({ verifyActor: () => Promise.resolve(null) });
  const response = await handler(request(input));
  assertEquals(response.status, 401);
});

Deno.test("prepares once but fails closed without an approved payout provider", async () => {
  let preparations = 0;
  let pspCalls = 0;
  const handler = createPaymentReleaseHandler({
    verifyActor: () => Promise.resolve("84000000-0000-4000-8000-000000000004"),
    prepare: async () => {
      preparations++;
      return { intentId: "84000000-0000-4000-8000-000000000005", status: "manual_pending", amountClp: 44000, decision: "prepared", denialCode: null };
    },
  });
  const response = await handler(request(input));
  assertEquals(response.status, 503);
  assertEquals(preparations, 1);
  assertEquals(pspCalls, 0);
  assertEquals(await response.json(), {
    ok: false,
    data: {
      intentId: "84000000-0000-4000-8000-000000000005",
      status: "manual_pending",
      amountClp: 44000,
      decision: "prepared",
      denialCode: null,
    },
    error: { code: "PAYOUT_PROVIDER_UNAVAILABLE" },
  });
});

Deno.test("rejects a changed payload before preparing", async () => {
  let preparations = 0;
  const handler = createPaymentReleaseHandler({
    verifyActor: () => Promise.resolve("84000000-0000-4000-8000-000000000004"),
    prepare: async () => {
      preparations++;
      return { intentId: null, status: "blocked_by_hold", amountClp: 44000, decision: "denied", denialCode: "PAYOUT_HOLD_ACTIVE" };
    },
  });
  const response = await handler(request({ ...input, amountClp: 0 }));
  assertEquals(response.status, 400);
  assertEquals(preparations, 0);
});
