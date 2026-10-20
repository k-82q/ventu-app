import { assertEquals } from "jsr:@std/assert@1";
import { createOutboxHandler } from "../outbox-worker/worker.ts";
import type {
  ClaimedOutboxEvent,
  OutboxStore,
  WorkerTransports,
} from "../outbox-worker/types.ts";

const event = (id: string): ClaimedOutboxEvent => ({
  id,
  type: "booking.status_changed",
  recipient_id: "user-1",
  channel: "email",
  template_key: "booking.status_changed",
  payload: {
    booking_id: "83000000-0000-4000-8000-000000000003",
    from_status: "pending",
    to_status: "accepted",
  },
  attempts: 1,
  lease_token: `lease-${id}`,
  provider_message_id: null,
  provider_response: null,
  recipient_email: "user@example.com",
  push_tokens: [],
});

Deno.test("handler processes claimed events concurrently", async () => {
  let active = 0;
  let peak = 0;
  const store: OutboxStore = {
    claim: () => Promise.resolve([event("1"), event("2")]),
    ackSuccess: () => Promise.resolve(true),
    ackFailure: () => Promise.resolve(true),
  };
  const transports: WorkerTransports = {
    sendEmail: async () => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 10));
      active--;
      return { kind: "delivered", providerMessageId: "mail-1" };
    },
    sendPush: () => Promise.resolve({ kind: "failed", code: "unused" }),
    checkPushReceipts: () =>
      Promise.resolve({ kind: "failed", code: "unused" }),
  };
  const response = await createOutboxHandler({
    store,
    transports,
    workerToken: "worker-secret",
  })(
    new Request("https://worker", {
      method: "POST",
      headers: { Authorization: "Bearer worker-secret" },
    }),
  );

  assertEquals(response.status, 200);
  assertEquals(peak, 2);
});
