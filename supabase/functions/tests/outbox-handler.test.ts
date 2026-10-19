import { assertEquals } from "jsr:@std/assert@1";
import {
  createOutboxHandler,
  processOutboxEvent,
} from "../outbox-worker/worker.ts";
import type {
  ClaimedOutboxEvent,
  OutboxStore,
  WorkerTransports,
} from "../outbox-worker/types.ts";

const event: ClaimedOutboxEvent = {
  id: "81000000-0000-4000-8000-000000000001",
  type: "booking.notification",
  recipient_id: "82000000-0000-4000-8000-000000000002",
  channel: "email",
  template_key: "booking.status_changed",
  payload: {
    booking_id: "83000000-0000-4000-8000-000000000003",
    to_status: "accepted",
  },
  attempts: 1,
  lease_token: "84000000-0000-4000-8000-000000000004",
  provider_message_id: null,
  provider_response: null,
  recipient_email: "person@example.test",
  push_tokens: [{
    id: "85000000-0000-4000-8000-000000000005",
    expoToken: "ExponentPushToken[valid]",
  }],
};

function store(events: ClaimedOutboxEvent[] = [event]) {
  const successes: unknown[] = [];
  const failures: unknown[] = [];
  const redactions: number[] = [];
  const value: OutboxStore & { successes: unknown[]; failures: unknown[]; redactions: number[] } = {
    claim: () => Promise.resolve(events),
    redactExpiredConfirmations: () => {
      redactions.push(1);
      return Promise.resolve(0);
    },
    ackSuccess: (input) => {
      successes.push(input);
      return Promise.resolve(true);
    },
    ackFailure: (input) => {
      failures.push(input);
      return Promise.resolve(true);
    },
    successes,
    failures,
    redactions,
  };
  return value;
}

function transports(
  overrides: Partial<WorkerTransports> = {},
): WorkerTransports {
  return {
    sendEmail: () =>
      Promise.resolve({ kind: "delivered", providerMessageId: "email-1" }),
    sendPush: () =>
      Promise.resolve({ kind: "accepted", tickets: [], invalidTokenIds: [] }),
    checkPushReceipts: () =>
      Promise.resolve({ kind: "delivered", invalidTokenIds: [] }),
    ...overrides,
  };
}

Deno.test("rejects unauthenticated worker calls before claiming", async () => {
  const database = store();
  const handler = createOutboxHandler({
    store: database,
    transports: transports(),
    workerToken: "worker-secret",
  });
  const response = await handler(
    new Request("http://localhost/outbox-worker", { method: "POST" }),
  );

  assertEquals(response.status, 401);
  assertEquals(database.successes, []);
  assertEquals(database.failures, []);
});

Deno.test("claims without accepting a caller-supplied recipient and returns only aggregate counts", async () => {
  const database = store();
  const handler = createOutboxHandler({
    store: database,
    transports: transports(),
    workerToken: "worker-secret",
  });
  const response = await handler(
    new Request("http://localhost/outbox-worker", {
      method: "POST",
      headers: {
        Authorization: "Bearer worker-secret",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ userId: "attacker" }),
    }),
  );

  assertEquals(response.status, 200);
  assertEquals(database.redactions.length, 1);
  assertEquals(await response.json(), {
    ok: true,
    claimed: 1,
    delivered: 1,
    accepted: 0,
    retried: 0,
    failed: 0,
    technical_error: 0,
  });
  assertEquals(
    JSON.stringify(
      await new Response(JSON.stringify(database.successes)).json(),
    ).includes("person@example.test"),
    false,
  );
});

Deno.test("in-app transport ACK carries rendered content for atomic persistence", async () => {
  const database = store([{ ...event, channel: "in_app" }]);
  await processOutboxEvent(
    { ...event, channel: "in_app" },
    database,
    transports(),
  );

  assertEquals(database.successes[0], {
    eventId: event.id,
    leaseToken: event.lease_token,
    title: "Solicitud aceptada",
    body: "Tu solicitud fue aceptada.",
    deeplink: "/reserva/83000000-0000-4000-8000-000000000003",
    kind: "booking",
  });
});

Deno.test("transient email failure is NACKed for database backoff", async () => {
  const database = store();
  const outcome = await processOutboxEvent(
    event,
    database,
    transports({
      sendEmail: () =>
        Promise.resolve({ kind: "retry", code: "RESEND_UNAVAILABLE" }),
    }),
  );

  assertEquals(outcome, "retried");
  assertEquals(database.failures[0], {
    eventId: event.id,
    leaseToken: event.lease_token,
    errorCode: "RESEND_UNAVAILABLE",
    permanent: false,
    invalidTokenIds: [],
  });
});

Deno.test("accepted push ticket is ACKed for a later receipt check", async () => {
  const database = store();
  const tickets = [{ tokenId: event.push_tokens[0].id, ticketId: "ticket-1" }];
  const outcome = await processOutboxEvent(
    { ...event, channel: "push" },
    database,
    transports({
      sendPush: () =>
        Promise.resolve({ kind: "accepted", tickets, invalidTokenIds: [] }),
    }),
  );

  assertEquals(outcome, "accepted");
  assertEquals(database.successes[0], {
    eventId: event.id,
    leaseToken: event.lease_token,
    providerMessageId: "ticket-1",
    providerResponse: { tickets },
    awaitReceipt: true,
    invalidTokenIds: [],
  });
});

Deno.test("push batch retry ACK preserves retry and unknown token IDs", async () => {
  const database = store();
  const outcome = await processOutboxEvent(
    { ...event, channel: "push" },
    database,
    transports({
      sendPush: () =>
        Promise.resolve({
          kind: "retry",
          code: "EXPO_UNAVAILABLE",
          retryTokenIds: [event.push_tokens[0].id],
          errorTokenIds: ["86000000-0000-4000-8000-000000000006"],
        }),
    }),
  );

  assertEquals(outcome, "retried");
  assertEquals(database.failures[0], {
    eventId: event.id,
    leaseToken: event.lease_token,
    errorCode: "EXPO_UNAVAILABLE",
    permanent: false,
    invalidTokenIds: [],
    retryTokenIds: [event.push_tokens[0].id],
    errorTokenIds: ["86000000-0000-4000-8000-000000000006"],
  });
});

Deno.test("claimed push with tickets checks receipts instead of sending again", async () => {
  const database = store();
  const tickets = [{ tokenId: event.push_tokens[0].id, ticketId: "ticket-1" }];
  let checked = false;
  const outcome = await processOutboxEvent(
    {
      ...event,
      channel: "push",
      provider_response: { tickets },
    },
    database,
    transports({
      sendPush: () => Promise.reject(new Error("must not resend")),
      checkPushReceipts: (received) => {
        checked = received[0].ticketId === "ticket-1";
        return Promise.resolve({ kind: "delivered", invalidTokenIds: [] });
      },
    }),
  );

  assertEquals(checked, true);
  assertEquals(outcome, "delivered");
});

Deno.test("template errors become controlled permanent failures", async () => {
  const database = store();
  const outcome = await processOutboxEvent(
    { ...event, template_key: "unknown" },
    database,
    transports(),
  );

  assertEquals(outcome, "failed");
  assertEquals(database.failures[0], {
    eventId: event.id,
    leaseToken: event.lease_token,
    errorCode: "INVALID_TEMPLATE",
    permanent: true,
    invalidTokenIds: [],
  });
});

Deno.test("ACK failure is reported as technical and leaves the lease recoverable", async () => {
  const database = store();
  database.ackSuccess = () => Promise.resolve(false);
  const response = await createOutboxHandler({
    store: database,
    transports: transports(),
    workerToken: "worker-secret",
  })(
    new Request("http://localhost/outbox-worker", {
      method: "POST",
      headers: { Authorization: "Bearer worker-secret" },
    }),
  );

  assertEquals(response.status, 500);
  assertEquals((await response.json()).technical_error, 1);
});

Deno.test("claim infrastructure failure is not counted as delivery failure", async () => {
  const database = store();
  database.claim = () => Promise.reject(new Error("database unavailable"));
  const response = await createOutboxHandler({
    store: database,
    transports: transports(),
    workerToken: "worker-secret",
  })(
    new Request("http://localhost/outbox-worker", {
      method: "POST",
      headers: { Authorization: "Bearer worker-secret" },
    }),
  );

  assertEquals(response.status, 500);
  assertEquals(await response.json(), { ok: false, error: "CLAIM_FAILED" });
});
