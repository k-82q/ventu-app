import { assertEquals } from "jsr:@std/assert@1";
import { processOutboxEvent } from "../outbox-worker/worker.ts";
import type {
  ClaimedOutboxEvent,
  OutboxStore,
  WorkerTransports,
} from "../outbox-worker/types.ts";

const event: ClaimedOutboxEvent = {
  id: "81000000-0000-4000-8000-000000000001",
  type: "booking.notification",
  recipient_id: "82000000-0000-4000-8000-000000000002",
  channel: "push",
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
  const value: OutboxStore & { successes: unknown[]; failures: unknown[] } = {
    claim: () => Promise.resolve(events),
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

Deno.test("accepted push ticket is ACKed for a later receipt check", async () => {
  const database = store();
  const tickets = [{ tokenId: event.push_tokens[0].id, ticketId: "ticket-1" }];
  const outcome = await processOutboxEvent(
    event,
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

Deno.test("push data carries the rendered deeplink, not just the raw booking id", async () => {
  const database = store();
  const calls: unknown[] = [];
  await processOutboxEvent(
    event,
    database,
    transports({
      sendPush: (input) => {
        calls.push(input);
        return Promise.resolve({ kind: "accepted", tickets: [], invalidTokenIds: [] });
      },
    }),
  );

  assertEquals(calls[0], {
    title: "Solicitud aceptada",
    body: "Tu solicitud fue aceptada.",
    data: {
      deeplink: "/reserva/83000000-0000-4000-8000-000000000003",
      bookingId: "83000000-0000-4000-8000-000000000003",
    },
    tokens: event.push_tokens,
  });
});

Deno.test("push batch retry ACK preserves retry and unknown token IDs", async () => {
  const database = store();
  const outcome = await processOutboxEvent(
    event,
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
    { ...event, provider_response: { tickets } },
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
