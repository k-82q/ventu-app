import { assertEquals } from "jsr:@std/assert@1";
import { createRpcOutboxStore } from "../outbox-worker/store.ts";

const EVENT_ID = "81000000-0000-4000-8000-000000000001";
const LEASE_TOKEN = "84000000-0000-4000-8000-000000000004";
const TOKEN_ID = "85000000-0000-4000-8000-000000000005";
const WORKER_ID = "86000000-0000-4000-8000-000000000006";

Deno.test("RPC store claims by worker lease only and maps claimed rows", async () => {
  const calls: unknown[] = [];
  const claimed = [{ id: EVENT_ID, lease_token: LEASE_TOKEN }];
  const rpc = (name: string, args: Record<string, unknown>) => {
    calls.push({ name, args });
    return Promise.resolve({ data: claimed, error: null });
  };
  const database = createRpcOutboxStore({ rpc }, WORKER_ID, 10);

  assertEquals(await database.claim(), claimed);
  assertEquals(calls[0], {
    name: "claim_outbox_events",
    args: { p_worker_id: WORKER_ID, p_limit: 10, p_lease_seconds: 120 },
  });
});

Deno.test("RPC store exposes service-role expiry redaction", async () => {
  const calls: unknown[] = [];
  const rpc = (name: string, args: Record<string, unknown>) => {
    calls.push({ name, args });
    return Promise.resolve({ data: 2, error: null });
  };
  const database = createRpcOutboxStore({ rpc }, WORKER_ID, 10);

  assertEquals(await database.redactExpiredConfirmations?.(), 2);
  assertEquals(calls[0], {
    name: "redact_expired_confirmation_notifications",
    args: { p_confirmation_id: null },
  });
});

Deno.test("RPC store ACK sends only controlled error code and token ids", async () => {
  const calls: unknown[] = [];
  const rpc = (name: string, args: Record<string, unknown>) => {
    calls.push({ name, args });
    return Promise.resolve({ data: true, error: null });
  };
  const database = createRpcOutboxStore({ rpc }, WORKER_ID, 10);

  await database.ackFailure({
    eventId: EVENT_ID,
    leaseToken: LEASE_TOKEN,
    errorCode: "EXPO_UNAVAILABLE",
    permanent: false,
    invalidTokenIds: [TOKEN_ID],
    retryTokenIds: [TOKEN_ID],
  });
  assertEquals(calls[0], {
    name: "ack_outbox_failure",
    args: {
      p_event_id: EVENT_ID,
      p_lease_token: LEASE_TOKEN,
      p_error_code: "EXPO_UNAVAILABLE",
      p_permanent: false,
      p_invalid_token_ids: [TOKEN_ID],
      p_retry_token_ids: [TOKEN_ID],
      p_error_token_ids: [],
    },
  });
});
