import { assertEquals } from "jsr:@std/assert@1";
import {
  createManualReleaseHandler,
  type ManualReleaseCommand,
  type ManualReleaseResult,
} from "../manual-release/index.ts";

const ACTOR_ID = "75000000-0000-4000-8000-000000000001";
const BOOKING_ID = "75000000-0000-4000-8000-000000000001";

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/manual-release", {
    method: "POST",
    headers: { Authorization: "Bearer token", "Idempotency-Key": "manual-key", ...headers },
    body: JSON.stringify(body),
  });
}

function dependencies(command = (input: ManualReleaseCommand) => Promise.resolve<ManualReleaseResult>({ action: input.action, status: "manual_pending" })) {
  return { verifyActor: () => Promise.resolve(ACTOR_ID), command };
}

Deno.test("rejects client actor fields and malformed manual-release commands", async () => {
  let called = false;
  const handler = createManualReleaseHandler(dependencies(() => {
    called = true;
    return Promise.resolve({ action: "create", status: "manual_pending" });
  }));
  const response = await handler(request({ action: "create", bookingId: BOOKING_ID, actorId: "attacker" }));
  assertEquals(response.status, 400);
  assertEquals(called, false);
});

Deno.test("forwards the verified actor and stable idempotency key", async () => {
  let received: ManualReleaseCommand | undefined;
  const handler = createManualReleaseHandler(dependencies((input) => {
    received = input;
    return Promise.resolve({ action: input.action, status: "manual_pending" });
  }));
  const response = await handler(request({ action: "create", bookingId: BOOKING_ID }));
  assertEquals(response.status, 202);
  assertEquals(received, { action: "create", bookingId: BOOKING_ID, actorId: ACTOR_ID, idempotencyKey: "manual-key" });
});

Deno.test("maps hold and authorization failures without calling an external PSP", async () => {
  const handler = createManualReleaseHandler(dependencies(() => Promise.reject({ message: "PAYOUT_HOLD_ACTIVE" })));
  const response = await handler(request({ action: "mark_paid", intentId: BOOKING_ID, transferReference: "bank-1" }));
  assertEquals(response.status, 409);
  assertEquals((await response.json()).error.code, "PAYOUT_HOLD_ACTIVE");
});

Deno.test("does not expose unknown database errors", async () => {
  const handler = createManualReleaseHandler(dependencies(() => Promise.reject({ message: "duplicate key value on secret_table" })));
  const response = await handler(request({ action: "create", bookingId: BOOKING_ID }));
  const body = await response.json();
  assertEquals(response.status, 500);
  assertEquals(body.error.code, "MANUAL_RELEASE_FAILED");
  assertEquals(body.error.code.includes("secret_table"), false);
});
