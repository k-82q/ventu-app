import { assertEquals } from "jsr:@std/assert@1";
import { createPaymentRefundHandler } from "../payment-refund/index.ts";
import { validateRefundRecovery } from "../payment-refund/policy.ts";

const PAYMENT_ID = "63000000-0000-4000-8000-000000000001";
const REFUND_ID = "73000000-0000-4000-8000-000000000001";
const ACTOR_ID = "41000000-0000-4000-8000-000000000001";

function request(body: unknown, token = "admin-token") {
  return new Request("http://localhost/payment-refund", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Idempotency-Key": "refund-key",
    },
    body: JSON.stringify(body),
  });
}

function intent(status: "pending" | "succeeded" = "pending") {
  return {
    refundId: REFUND_ID,
    paymentId: PAYMENT_ID,
    amountClp: 20_000,
    reason: "duplicate charge",
    status,
    pspToken: "psp-token",
    pspBalanceBefore: 50_000,
  };
}

Deno.test("rejects a request from an unauthenticated actor", async () => {
  const handler = createPaymentRefundHandler({
    verifyActor: () => Promise.resolve(null),
  });
  assertEquals(
    (await handler(
      request({ paymentId: PAYMENT_ID, amountClp: 20_000, reason: "x" }),
    )).status,
    401,
  );
});

Deno.test("maps a non-admin database rejection to forbidden", async () => {
  const handler = createPaymentRefundHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
    createIntent: () => Promise.reject(new Error("REFUND_ADMIN_REQUIRED")),
  });
  assertEquals(
    (await handler(
      request({ paymentId: PAYMENT_ID, amountClp: 20_000, reason: "x" }),
    )).status,
    403,
  );
});

Deno.test("requires a non-empty reason before creating a durable operation", async () => {
  let created = false;
  const handler = createPaymentRefundHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
    createIntent: () => {
      created = true;
      return Promise.resolve(intent());
    },
  });
  assertEquals(
    (await handler(
      request({ paymentId: PAYMENT_ID, amountClp: 20_000, reason: " " }),
    )).status,
    400,
  );
  assertEquals(created, false);
});

Deno.test("executes a partial Webpay refund once and returns the durable result", async () => {
  const calls: string[] = [];
  const handler = createPaymentRefundHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
    createIntent: () => Promise.resolve(intent()),
    claim: () =>
      Promise.resolve({
        claimed: true,
        ...intent(),
        status: "processing" as const,
      }),
    psp: {
      status: () => {
        calls.push("status");
        return Promise.resolve({ status: "CAPTURED", balance: 50_000 });
      },
      refund: () => {
        calls.push("refund");
        return Promise.resolve({
          type: "NULLIFIED",
          response_code: 0,
          nullified_amount: 20_000,
          balance: 30_000,
        });
      },
    },
    apply: ({ status }) => {
      calls.push(`apply:${status}`);
      return Promise.resolve(status);
    },
  });
  const response = await handler(
    request({
      paymentId: PAYMENT_ID,
      amountClp: 20_000,
      reason: "duplicate charge",
    }),
  );
  assertEquals(response.status, 200);
  assertEquals(calls, ["status", "refund", "apply:succeeded"]);
});

Deno.test("keeps a timeout unknown and never sends a second refund", async () => {
  let refunds = 0;
  let applied = "";
  const handler = createPaymentRefundHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
    createIntent: () => Promise.resolve(intent()),
    claim: () =>
      Promise.resolve({
        claimed: true,
        ...intent(),
        status: "processing" as const,
      }),
    psp: {
      status: () => Promise.resolve({ status: "CAPTURED", balance: 50_000 }),
      refund: () => {
        refunds++;
        return Promise.reject(new Error("timeout"));
      },
    },
    apply: ({ status }) => {
      applied = status;
      return Promise.resolve(status);
    },
  });
  assertEquals(
    (await handler(
      request({
        paymentId: PAYMENT_ID,
        amountClp: 20_000,
        reason: "duplicate charge",
      }),
    )).status,
    202,
  );
  assertEquals({ refunds, applied }, { refunds: 1, applied: "unknown" });
});

Deno.test("recovers an unknown refund only when status proves the exact balance delta", async () => {
  let applied = "";
  const handler = createPaymentRefundHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
    claim: () =>
      Promise.resolve({
        claimed: false,
        ...intent(),
        status: "unknown" as const,
      }),
    psp: {
      status: () =>
        Promise.resolve({ status: "PARTIALLY_NULLIFIED", balance: 30_000 }),
      refund: () => Promise.reject(new Error("must not call refund")),
    },
    apply: ({ status }) => {
      applied = status;
      return Promise.resolve(status);
    },
  });
  assertEquals(
    (await handler(request({ action: "recover", refundId: REFUND_ID }))).status,
    200,
  );
  assertEquals(applied, "succeeded");
});

Deno.test("processes an existing cancellation intent through the administrative executor", async () => {
  const calls: string[] = [];
  const handler = createPaymentRefundHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
    getIntent: () => Promise.resolve(intent()),
    claim: () =>
      Promise.resolve({
        claimed: true,
        ...intent(),
        status: "processing" as const,
      }),
    psp: {
      status: () => {
        calls.push("status");
        return Promise.resolve({ status: "CAPTURED", balance: 50_000 });
      },
      refund: () => {
        calls.push("refund");
        return Promise.resolve({
          type: "NULLIFIED",
          response_code: 0,
          nullified_amount: 20_000,
          balance: 30_000,
        });
      },
    },
    apply: ({ status }) => {
      calls.push(`apply:${status}`);
      return Promise.resolve(status);
    },
  });
  const response = await handler(
    request({ action: "process", refundId: REFUND_ID }),
  );
  assertEquals(response.status, 200);
  assertEquals(calls, ["status", "refund", "apply:succeeded"]);
});

Deno.test("advertises the shared Supabase client CORS headers", async () => {
  const handler = createPaymentRefundHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
  });
  const response = await handler(
    new Request("http://localhost/payment-refund", { method: "OPTIONS" }),
  );
  assertEquals(
    response.headers.get("Access-Control-Allow-Headers"),
    "authorization, apikey, content-type, x-client-info, idempotency-key, x-retry-count, traceparent, tracestate, baggage",
  );
});

Deno.test("does not process an existing intent when the atomic claim rejects the actor", async () => {
  let refunded = false;
  const handler = createPaymentRefundHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
    getIntent: () => Promise.resolve(intent()),
    claim: () => Promise.reject(new Error("REFUND_ADMIN_REQUIRED")),
    psp: {
      status: () => Promise.resolve({ status: "CAPTURED", balance: 50_000 }),
      refund: () => {
        refunded = true;
        return Promise.resolve({});
      },
    },
  });
  assertEquals(
    (await handler(request({ action: "process", refundId: REFUND_ID }))).status,
    403,
  );
  assertEquals(refunded, false);
});

Deno.test("does not retry the PSP when persistence fails after an external success", async () => {
  let refunds = 0;
  let applies = 0;
  const handler = createPaymentRefundHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
    createIntent: () => Promise.resolve(intent()),
    claim: () =>
      Promise.resolve({
        claimed: true,
        ...intent(),
        status: "processing" as const,
      }),
    psp: {
      status: () => Promise.resolve({ status: "CAPTURED", balance: 50_000 }),
      refund: () => {
        refunds++;
        return Promise.resolve({
          type: "NULLIFIED",
          response_code: 0,
          nullified_amount: 20_000,
          balance: 30_000,
        });
      },
    },
    apply: ({ status }) => {
      applies++;
      if (status === "succeeded") {
        return Promise.reject(new Error("DB_WRITE_FAILED"));
      }
      return Promise.resolve(status);
    },
  });
  assertEquals(
    (await handler(
      request({
        paymentId: PAYMENT_ID,
        amountClp: 20_000,
        reason: "duplicate charge",
      }),
    )).status,
    202,
  );
  assertEquals({ refunds, applies }, { refunds: 1, applies: 1 });
});

Deno.test("requires the recovery claim to enforce administrator authorization", async () => {
  let actorSeen = "";
  const handler = createPaymentRefundHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
    claim: (_refundId, actorId) => {
      actorSeen = actorId;
      return Promise.reject(new Error("REFUND_ADMIN_REQUIRED"));
    },
  });
  assertEquals(
    (await handler(request({ action: "recover", refundId: REFUND_ID }))).status,
    403,
  );
  assertEquals(actorSeen, ACTOR_ID);
});

Deno.test("recovery evidence is conservative and PSP-status bound", () => {
  assertEquals(
    validateRefundRecovery("PARTIALLY_NULLIFIED", 50_000, 30_000, 20_000)
      .recovery,
    true,
  );
  try {
    validateRefundRecovery("REVERSED", 50_000, 30_000, 20_000);
    throw new Error("expected rejection");
  } catch (error) {
    assertEquals((error as Error).message, "REFUND_RECONCILIATION_REQUIRED");
  }
});
