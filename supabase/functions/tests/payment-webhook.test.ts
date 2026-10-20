import { assertEquals } from "jsr:@std/assert@1";
import { verifyWebhookSignature } from "../payment-webhook/signature.ts";
import { processWebhookEvent } from "../payment-webhook/process-event.ts";
import type { ProcessDependencies } from "../payment-webhook/process-event.ts";
import type { PaymentLedgerStatus } from "../payment-webhook/reducer.ts";
import { createPaymentWebhookHandler } from "../payment-webhook/index.ts";

const SECRET = "test-secret";

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(signature)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ── OBS-58: firma y frescura ────────────────────────────────────────────────

Deno.test("rejects a request without a signature header", async () => {
  const result = await verifyWebhookSignature({
    rawBody: "{}", header: null, secret: SECRET, now: new Date(), toleranceSeconds: 300,
  });
  assertEquals(result, { ok: false, reason: "MISSING_SIGNATURE" });
});

Deno.test("rejects an invalid signature even with a fresh timestamp", async () => {
  const now = new Date();
  const timestamp = Math.floor(now.getTime() / 1000);
  const result = await verifyWebhookSignature({
    rawBody: '{"id":"evt-1"}',
    header: `t=${timestamp},v1=${"0".repeat(64)}`,
    secret: SECRET, now, toleranceSeconds: 300,
  });
  assertEquals(result, { ok: false, reason: "INVALID_SIGNATURE" });
});

Deno.test("rejects a correctly signed but stale timestamp", async () => {
  const now = new Date();
  const staleTimestamp = Math.floor(now.getTime() / 1000) - 600;
  const rawBody = '{"id":"evt-1"}';
  const signature = await hmacHex(SECRET, `${staleTimestamp}.${rawBody}`);
  const result = await verifyWebhookSignature({
    rawBody, header: `t=${staleTimestamp},v1=${signature}`, secret: SECRET, now, toleranceSeconds: 300,
  });
  assertEquals(result, { ok: false, reason: "TIMESTAMP_SKEW" });
});

Deno.test("accepts a correctly signed, fresh request", async () => {
  const now = new Date();
  const timestamp = Math.floor(now.getTime() / 1000);
  const rawBody = '{"id":"evt-1"}';
  const signature = await hmacHex(SECRET, `${timestamp}.${rawBody}`);
  const result = await verifyWebhookSignature({
    rawBody, header: `t=${timestamp},v1=${signature}`, secret: SECRET, now, toleranceSeconds: 300,
  });
  assertEquals(result, { ok: true });
});

Deno.test("the handler rejects an unsigned request before any processing", async () => {
  let processed = false;
  Deno.env.set("PAYMENT_WEBHOOK_SECRET", SECRET);
  const handler = createPaymentWebhookHandler({
    process: () => {
      processed = true;
      return Promise.resolve({ httpStatus: 200, result: "applied" });
    },
  });

  const response = await handler(new Request("http://localhost/payment-webhook", {
    method: "POST",
    body: '{"id":"evt-1","pspReference":"ref-1","status":"PAID"}',
  }));

  assertEquals(response.status, 401);
  assertEquals(processed, false);
});

// ── OBS-59/60: dedupe y convergencia (fake store en memoria) ──────────────

function fakeStore(initialStatus: PaymentLedgerStatus) {
  const payment = { id: "pay-1", status: initialStatus };
  const events = new Map<string, { id: string; paymentId: string | null; result: string | null; payloadHash: string }>();
  const audit: { from: PaymentLedgerStatus; to: PaymentLedgerStatus }[] = [];
  let seq = 0;

  const deps: ProcessDependencies = {
    findEventByExternalId: (id) => Promise.resolve(events.get(id) ?? null),
    findPaymentByReference: () => Promise.resolve({ ...payment }),
    findPaymentById: (id) => Promise.resolve(id === payment.id ? { ...payment } : null),
    insertPendingEvent: (event) => {
      const id = `evt-${++seq}`;
      events.set(event.externalEventId, { id, paymentId: event.paymentId, result: null, payloadHash: event.payloadHash });
      return Promise.resolve(id);
    },
    finalizeEvent: (id, params) => {
      for (const [key, row] of events) {
        if (row.id === id) events.set(key, { ...row, paymentId: params.paymentId, result: params.result });
      }
      return Promise.resolve();
    },
    applyStatusCas: (id, expected, next) => {
      if (payment.id !== id || payment.status !== expected) return Promise.resolve(false);
      payment.status = next;
      return Promise.resolve(true);
    },
    insertAuditEvent: (_id, from, to) => {
      audit.push({ from, to });
      return Promise.resolve();
    },
  };
  return { deps, payment, audit };
}

function event(id: string, reportedStatus: PaymentLedgerStatus) {
  return { externalEventId: id, pspReference: "ref-1", reportedStatus, payloadHash: `hash-${id}` };
}

Deno.test("a duplicate event is acknowledged without repeating effects", async () => {
  const { deps, audit } = fakeStore("not_started");
  const first = await processWebhookEvent(deps, event("evt-1", "paid"));
  const second = await processWebhookEvent(deps, event("evt-1", "paid"));

  assertEquals(first.result, "applied");
  assertEquals(second.result, "duplicate");
  assertEquals(audit.length, 1);
});

Deno.test("the same event identity with a different payload hash is rejected", async () => {
  const { deps, audit } = fakeStore("not_started");
  await processWebhookEvent(deps, event("evt-collision", "paid"));

  const outcome = await processWebhookEvent(deps, {
    ...event("evt-collision", "paid"),
    payloadHash: "different-hash",
  });

  assertEquals(outcome, { httpStatus: 409, result: "idempotency_conflict" });
  assertEquals(audit.length, 1);
});

Deno.test("a unique reservation race reuses the existing event row", async () => {
  const { deps, audit } = fakeStore("not_started");
  const insert = deps.insertPendingEvent;
  deps.insertPendingEvent = async (pending) => {
    const id = await insert(pending);
    throw Object.assign(new Error("duplicate reservation"), { code: "23505" });
  };

  const outcome = await processWebhookEvent(deps, event("evt-race", "paid"));

  assertEquals(outcome.result, "applied");
  assertEquals(audit.length, 1);
});

Deno.test("ten concurrent deliveries produce one event and one audit effect", async () => {
  const { deps, audit } = fakeStore("not_started");
  const outcomes = await Promise.all(
    Array.from({ length: 10 }, () => processWebhookEvent(deps, event("evt-burst", "paid"))),
  );

  assertEquals(outcomes.filter((item) => item.result === "applied").length, 1);
  assertEquals(outcomes.every((item) => ["applied", "duplicate", "ignored_stale"].includes(item.result)), true);
  assertEquals(audit.length, 1);
});

Deno.test("an older event cannot degrade the current status", async () => {
  const { deps } = fakeStore("paid");
  const outcome = await processWebhookEvent(deps, event("evt-old", "authorized_or_held"));

  assertEquals(outcome.result, "ignored_stale");
  assertEquals(outcome.status, "paid");
});

Deno.test("processing the same two events in reverse arrival order converges to the same status", async () => {
  const forward = fakeStore("not_started");
  await processWebhookEvent(forward.deps, event("a", "authorized_or_held"));
  await processWebhookEvent(forward.deps, event("b", "paid"));

  const reversed = fakeStore("not_started");
  await processWebhookEvent(reversed.deps, event("b", "paid"));
  await processWebhookEvent(reversed.deps, event("a", "authorized_or_held"));

  assertEquals(forward.payment.status, "paid");
  assertEquals(reversed.payment.status, "paid");
});

Deno.test("a missing event that arrives later corrects the status without manual intervention", async () => {
  const { deps, payment, audit } = fakeStore("not_started");

  await processWebhookEvent(deps, event("p1", "pending"));
  assertEquals(payment.status, "pending");

  await processWebhookEvent(deps, event("p2-late", "paid"));
  assertEquals(payment.status, "paid");
  assertEquals(audit, [
    { from: "not_started", to: "pending" },
    { from: "pending", to: "paid" },
  ]);
});
