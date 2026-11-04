import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { createPaymentCheckoutHandler } from "../payment-checkout/index.ts";
import { webpayClient, type PspResult } from "../_shared/webpay-client.ts";

const ACTOR_ID = "41000000-0000-4000-8000-000000000001";
const BOOKING_ID = "52000000-0000-4000-8000-000000000001";
const PAYMENT_ID = "63000000-0000-4000-8000-000000000001";
const ABORTED = "Transaction has an invalid finished state: aborted";
const context = { paymentId: PAYMENT_ID, bookingId: BOOKING_ID, status: "pending", grossAmount: 32000 };

function request(body: unknown) {
  return new Request("http://localhost/payment-checkout", {
    method: "POST",
    headers: { Authorization: "Bearer token" },
    body: JSON.stringify(body),
  });
}

function withWebpay422(errorMessage: string, run: () => Promise<void>) {
  return async () => {
    Deno.env.set("WEBPAY_COMMERCE_CODE", "597055555532");
    Deno.env.set("WEBPAY_API_KEY", "test-key");
    const realFetch = globalThis.fetch;
    globalThis.fetch = () => Promise.resolve(new Response(JSON.stringify({ error_message: errorMessage }), { status: 422 }));
    try { await run(); } finally { globalThis.fetch = realFetch; }
  };
}

function handlerWith(commitError: Error, recorded: Array<{ action: string; result: PspResult }>) {
  return createPaymentCheckoutHandler({
    verifyActor: () => Promise.resolve(ACTOR_ID),
    loadCommitContext: () => Promise.resolve(context),
    recordCommitResult: (input, result) => {
      recorded.push({ action: input.action, result });
      return Promise.resolve("failed");
    },
    pspClient: {
      createOrder: () => Promise.reject(new Error("unused")),
      commit: () => Promise.reject(commitError),
      status: () => Promise.reject(new Error("unused")),
    },
  });
}

Deno.test("webpay client: a 422 'invalid finished state: aborted' is reported as an aborted transaction", withWebpay422(ABORTED, async () => {
  await assertRejects(() => webpayClient.commit("token-1"), Error, "WEBPAY_TRANSACTION_ABORTED");
}));

Deno.test("webpay client: any other 422 stays a generic request failure", withWebpay422("Invalid value for parameter: token", async () => {
  await assertRejects(() => webpayClient.commit("token-1"), Error, "WEBPAY_REQUEST_FAILED");
}));

Deno.test("an aborted Webpay commit records 'abort' and answers 200 failed instead of 500", async () => {
  const recorded: Array<{ action: string; result: PspResult }> = [];
  const handler = handlerWith(new Error("WEBPAY_TRANSACTION_ABORTED"), recorded);

  const response = await handler(request({ action: "commit", paymentId: PAYMENT_ID, token: "token-1" }));
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body, { ok: true, data: { ...context, status: "failed" } });
  assertEquals(recorded, [{ action: "abort", result: { error_message: ABORTED } }]);
});

Deno.test("a generic Webpay failure on commit never records an abort", async () => {
  const recorded: Array<{ action: string; result: PspResult }> = [];
  const handler = handlerWith(new Error("WEBPAY_REQUEST_FAILED"), recorded);

  const response = await handler(request({ action: "commit", paymentId: PAYMENT_ID, token: "token-1" }));

  assertEquals(response.status, 500);
  assertEquals(recorded, []);
});
