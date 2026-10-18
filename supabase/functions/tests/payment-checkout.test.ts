import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  createPaymentCheckoutHandler,
  type CheckoutInput,
  type CheckoutResult,
} from "../payment-checkout/index.ts";
import type { PspOrder } from "../payment-checkout/psp-client.ts";

const ACTOR_ID = "41000000-0000-4000-8000-000000000001";
const BOOKING_ID = "52000000-0000-4000-8000-000000000001";
const PAYMENT_ID = "63000000-0000-4000-8000-000000000001";

const result: CheckoutResult = {
  paymentId: PAYMENT_ID,
  bookingId: BOOKING_ID,
  status: "pending",
  grossAmount: 32000,
};

const order: PspOrder = {
  orderId: `stub-${PAYMENT_ID}`,
  checkoutUrl: `https://sandbox.mercadopago.cl/checkout/stub/${PAYMENT_ID}`,
};

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/payment-checkout", {
    method: "POST",
    headers: { Authorization: "Bearer token", "Idempotency-Key": "key-1", ...headers },
    body: JSON.stringify(body),
  });
}

function deps(overrides: {
  checkout?: (input: CheckoutInput) => Promise<CheckoutResult>;
  findExistingPspOrder?: (paymentId: string) => Promise<PspOrder | null>;
} = {}) {
  return {
    verifyActor: () => Promise.resolve(ACTOR_ID),
    checkout: overrides.checkout ?? (() => Promise.resolve(result)),
    pspClient: { createOrder: () => Promise.resolve(order) },
    findExistingPspOrder: overrides.findExistingPspOrder ?? (() => Promise.resolve(null)),
    attachPspReference: () => Promise.resolve(),
  };
}

Deno.test("forwards the public contract, derives actor from the JWT, and returns the PSP order", async () => {
  let received: CheckoutInput | undefined;
  const handler = createPaymentCheckoutHandler(deps({
    checkout: (input) => {
      received = input;
      return Promise.resolve(result);
    },
  }));

  const response = await handler(request({ bookingId: BOOKING_ID }));
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(received, { actorId: ACTOR_ID, bookingId: BOOKING_ID, idempotencyKey: "key-1" });
  assertEquals(body, {
    ok: true,
    data: {
      paymentId: PAYMENT_ID,
      bookingId: BOOKING_ID,
      status: "pending",
      amountClp: 32000,
      pspOrder: order,
    },
  });
});

Deno.test("the amount never comes from the client: an amount field in the body is rejected before touching the RPC", async () => {
  let called = false;
  const handler = createPaymentCheckoutHandler(deps({
    checkout: () => {
      called = true;
      return Promise.resolve(result);
    },
  }));

  for (const extra of [{ amountClp: 1 }, { amount_clp: 1 }, { grossAmount: 1 }, { amount: 1 }]) {
    const response = await handler(request({ bookingId: BOOKING_ID, ...extra }));
    assertEquals(response.status, 400);
  }
  assertEquals(called, false);
});

Deno.test("rejects client-supplied identity fields", async () => {
  let called = false;
  const handler = createPaymentCheckoutHandler(deps({
    checkout: () => {
      called = true;
      return Promise.resolve(result);
    },
  }));

  const response = await handler(request({ bookingId: BOOKING_ID, actorId: "attacker" }));

  assertEquals(response.status, 400);
  assertEquals(called, false);
});

Deno.test("idempotency: the same Idempotency-Key is forwarded verbatim on a retry, never rotated by this layer", async () => {
  const receivedKeys: string[] = [];
  const handler = createPaymentCheckoutHandler(deps({
    checkout: (input) => {
      receivedKeys.push(input.idempotencyKey);
      return Promise.resolve(result);
    },
  }));

  const first = await handler(request({ bookingId: BOOKING_ID }, { "Idempotency-Key": "retry-key" }));
  const second = await handler(request({ bookingId: BOOKING_ID }, { "Idempotency-Key": "retry-key" }));

  assertEquals(first.status, 200);
  assertEquals(second.status, 200);
  assertEquals(receivedKeys, ["retry-key", "retry-key"]);
});

Deno.test("idempotency (OBS-55 regression): a retry whose payment already has a PSP order reuses it instead of calling the PSP again", async () => {
  const calls = { psp: 0, attach: 0 };
  const handler = createPaymentCheckoutHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
    checkout: () => Promise.resolve(result),
    pspClient: { createOrder: () => { calls.psp += 1; return Promise.resolve(order); } },
    findExistingPspOrder: () => Promise.resolve(order),
    attachPspReference: () => { calls.attach += 1; return Promise.resolve(); },
  });

  const response = await handler(request({ bookingId: BOOKING_ID }, { "Idempotency-Key": "retry-key" }));
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body.data.pspOrder, order);
  assertEquals(calls, { psp: 0, attach: 0 }, "the RPC already resolved idempotency at the row level");
});

Deno.test("persists the full PSP order (not just the reference) so a later retry can be served without calling the PSP", async () => {
  let attached: { paymentId: string; order: PspOrder } | undefined;
  const handler = createPaymentCheckoutHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
    checkout: () => Promise.resolve(result),
    pspClient: { createOrder: () => Promise.resolve(order) },
    findExistingPspOrder: () => Promise.resolve(null),
    attachPspReference: (paymentId, pspOrder) => {
      attached = { paymentId, order: pspOrder };
      return Promise.resolve();
    },
  });

  await handler(request({ bookingId: BOOKING_ID }));

  assertEquals(attached, { paymentId: PAYMENT_ID, order });
});

Deno.test("idempotency: a changed request reusing the same key is rejected, not silently accepted", async () => {
  const handler = createPaymentCheckoutHandler(deps({
    checkout: () => Promise.reject({ message: "PAYMENT_IDEMPOTENCY_MISMATCH", code: "P0001" }),
  }));

  const response = await handler(request({ bookingId: BOOKING_ID }));
  const body = await response.json();

  assertEquals(response.status, 409);
  assertEquals(body.error.code, "PAYMENT_IDEMPOTENCY_MISMATCH");
});

Deno.test("booking no elegible para pagar: wrong booking status is rejected with a clear code", async () => {
  const handler = createPaymentCheckoutHandler(deps({
    checkout: () => Promise.reject({ message: "BOOKING_NOT_PAYABLE", code: "P0001" }),
  }));

  const response = await handler(request({ bookingId: BOOKING_ID }));
  const body = await response.json();

  assertEquals(response.status, 409);
  assertEquals(body.error.code, "BOOKING_NOT_PAYABLE");
});

Deno.test("booking ya pagado: an already-started payment is rejected with a clear code", async () => {
  const handler = createPaymentCheckoutHandler(deps({
    checkout: () => Promise.reject({ message: "PAYMENT_ALREADY_STARTED", code: "P0001" }),
  }));

  const response = await handler(request({ bookingId: BOOKING_ID }));
  const body = await response.json();

  assertEquals(response.status, 409);
  assertEquals(body.error.code, "PAYMENT_ALREADY_STARTED");
});

Deno.test("never calls the PSP when the booking fails eligibility or idempotency checks", async () => {
  let pspCalled = false;
  const handler = createPaymentCheckoutHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
    checkout: () => Promise.reject({ message: "BOOKING_NOT_PAYABLE", code: "P0001" }),
    pspClient: { createOrder: () => { pspCalled = true; return Promise.resolve(order); } },
    attachPspReference: () => Promise.resolve(),
  });

  await handler(request({ bookingId: BOOKING_ID }));

  assertEquals(pspCalled, false);
});

Deno.test("returns 401 when the JWT does not identify an actor", async () => {
  const handler = createPaymentCheckoutHandler({ ...deps(), verifyActor: () => Promise.resolve(null) });
  const response = await handler(request({ bookingId: BOOKING_ID }, { Authorization: "" }));
  assertEquals(response.status, 401);
});

for (const [code, status] of [
  ["BOOKING_NOT_FOUND", 404],
  ["FORBIDDEN", 403],
  ["BOOKING_STATE_CONFLICT", 409],
] as const) {
  Deno.test(`maps PostgREST errors to HTTP ${status} (${code})`, async () => {
    const rpcCode = code === "FORBIDDEN" ? "BOOKING_FORBIDDEN" : code;
    const handler = createPaymentCheckoutHandler(deps({
      checkout: () => Promise.reject({ message: rpcCode, code: "P0001" }),
    }));
    const response = await handler(request({ bookingId: BOOKING_ID }));
    const body = await response.json();
    assertEquals(response.status, status);
    assertEquals(body.ok, false);
    assertEquals(body.error.code, code);
  });
}

Deno.test("maps an unknown RPC error to a sanitized HTTP 500 without leaking internal details", async () => {
  const handler = createPaymentCheckoutHandler(deps({
    checkout: () => Promise.reject({
      message: "sensitive SQL failure",
      code: "XX000",
      details: "private relation details",
      hint: "private database hint",
    }),
  }));
  const response = await handler(request({ bookingId: BOOKING_ID }));
  const body = await response.json();

  assertEquals(response.status, 500);
  assertEquals(body, {
    ok: false,
    error: { code: "CHECKOUT_FAILED", message: "No se pudo iniciar el pago." },
  });
  assert(!JSON.stringify(body).includes("sensitive SQL failure"));
  assert(!JSON.stringify(body).includes("private relation details"));
});
