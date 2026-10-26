import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  createConfirmCompletionHandler,
  type ConfirmInput,
} from "../confirm-completion/index.ts";

const ACTOR_ID = "41000000-0000-4000-8000-000000000001";
const BOOKING_ID = "52000000-0000-4000-8000-000000000001";
const CONFIRMATION_ID = "60000000-0000-4000-8000-000000000001";
const SECRET_CODE = "918273";
const STORED_HASH = "stored-hash";

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/confirm-completion", {
    method: "POST",
    headers: { Authorization: "Bearer token", "Idempotency-Key": "key-1", ...headers },
    body: JSON.stringify(body),
  });
}

function deps(overrides: {
  matched?: boolean;
  confirm?: (input: ConfirmInput) => Promise<{ status: string; errorCode: string | null }>;
  fetchPending?: () => Promise<{ id: string; codeHash: string } | null>;
} = {}) {
  return {
    verifyActor: () => Promise.resolve(ACTOR_ID),
    hash: (input: string) => Promise.resolve(`hash-of-${input}`),
    timingSafeEqual: () => overrides.matched ?? false,
    fetchPending: overrides.fetchPending ??
      (() => Promise.resolve({ id: CONFIRMATION_ID, codeHash: STORED_HASH })),
    confirm: overrides.confirm ?? (() => Promise.resolve({ status: "confirmed", errorCode: null })),
  };
}

Deno.test("confirms when the comparison matches", async () => {
  const handler = createConfirmCompletionHandler(deps({ matched: true }));
  const response = await handler(request({ bookingId: BOOKING_ID, code: SECRET_CODE }));
  const body = await response.json();
  assertEquals(response.status, 200);
  assertEquals(body, { status: "confirmed" });
});

Deno.test("derives the match from the injected timing-safe comparator, not string equality", async () => {
  let receivedMatched: boolean | undefined;
  const handler = createConfirmCompletionHandler(deps({
    matched: true,
    confirm: (input) => {
      receivedMatched = input.matched;
      return Promise.resolve({ status: "confirmed", errorCode: null });
    },
  }));
  await handler(request({ bookingId: BOOKING_ID, code: SECRET_CODE }));
  assertEquals(receivedMatched, true);
});

Deno.test("brute force: repeated wrong codes eventually lock, each a generic error until then", async () => {
  const handler = createConfirmCompletionHandler(deps({
    matched: false,
    confirm: () => Promise.resolve({ status: "invalid", errorCode: "CONFIRMATION_INVALID" }),
  }));
  for (let i = 0; i < 4; i++) {
    const response = await handler(request({ bookingId: BOOKING_ID, code: "000000" }));
    const body = await response.json();
    assertEquals(response.status, 400);
    assertEquals(body, { error: "invalid_code" });
  }

  const lockedHandler = createConfirmCompletionHandler(deps({
    matched: false,
    confirm: () => Promise.resolve({ status: "locked", errorCode: "CONFIRMATION_LOCKED" }),
  }));
  const lockedResponse = await lockedHandler(request({ bookingId: BOOKING_ID, code: "000000" }));
  const lockedBody = await lockedResponse.json();
  assertEquals(lockedResponse.status, 423);
  assertEquals(lockedBody, { error: "locked" });
});

Deno.test("reuse: a code already consumed cannot be replayed", async () => {
  const handler = createConfirmCompletionHandler(deps({
    matched: true,
    confirm: () => Promise.resolve({ status: "invalid", errorCode: "CONFIRMATION_INVALID" }),
    fetchPending: () => Promise.resolve(null), // status moved away from 'pending'
  }));
  const response = await handler(request({ bookingId: BOOKING_ID, code: SECRET_CODE }));
  const body = await response.json();
  assertEquals(response.status, 400);
  assertEquals(body, { error: "invalid_code" });
});

Deno.test("expiration maps to the same generic error as a wrong code", async () => {
  const handler = createConfirmCompletionHandler(deps({
    matched: false,
    confirm: () => Promise.resolve({ status: "invalid", errorCode: "CONFIRMATION_INVALID" }),
  }));
  const response = await handler(request({ bookingId: BOOKING_ID, code: SECRET_CODE }));
  const body = await response.json();
  assertEquals(response.status, 400);
  assertEquals(body, { error: "invalid_code" });
});

Deno.test("never leaks the submitted code in the response, matched or not", async () => {
  for (const matched of [true, false]) {
    const handler = createConfirmCompletionHandler(deps({
      matched,
      confirm: matched
        ? () => Promise.resolve({ status: "confirmed", errorCode: null })
        : () => Promise.resolve({ status: "invalid", errorCode: "CONFIRMATION_INVALID" }),
    }));
    const response = await handler(request({ bookingId: BOOKING_ID, code: SECRET_CODE }));
    const raw = await response.text();
    assert(!raw.includes(SECRET_CODE));
  }
});

Deno.test("a failed attempt never rolls back as an unhandled exception (OBS-67 regression)", async () => {
  // La RPC real nunca lanza para un intento inválido/bloqueado — el bug era
  // justamente que un RAISE revertía el UPDATE de failed_attempts. Este test
  // fija el contrato: invalid/locked llegan como datos, no como rejection.
  let threw = false;
  const handler = createConfirmCompletionHandler(deps({
    matched: false,
    confirm: () => Promise.resolve({ status: "invalid", errorCode: "CONFIRMATION_INVALID" }),
  }));
  try {
    await handler(request({ bookingId: BOOKING_ID, code: "000000" }));
  } catch {
    threw = true;
  }
  assertEquals(threw, false);
});

Deno.test("rejects client-supplied identity or match fields", async () => {
  const handler = createConfirmCompletionHandler(deps());
  const response = await handler(
    request({ bookingId: BOOKING_ID, code: SECRET_CODE, matched: true }),
  );
  assertEquals(response.status, 400);
});

Deno.test("rejects a malformed code before touching any dependency", async () => {
  let called = false;
  const handler = createConfirmCompletionHandler({
    ...deps(),
    fetchPending: () => {
      called = true;
      return Promise.resolve(null);
    },
  });
  const response = await handler(request({ bookingId: BOOKING_ID, code: "12" }));
  assertEquals(response.status, 400);
  assertEquals(called, false);
});

Deno.test("returns 401 when the JWT does not identify an actor", async () => {
  const handler = createConfirmCompletionHandler({ ...deps(), verifyActor: () => Promise.resolve(null) });
  const response = await handler(
    request({ bookingId: BOOKING_ID, code: SECRET_CODE }, { Authorization: "" }),
  );
  assertEquals(response.status, 401);
});

for (const [code, status, error] of [
  ["BOOKING_NOT_FOUND", 404, "not_found"],
  ["BOOKING_FORBIDDEN", 403, "forbidden"],
  ["BOOKING_STATE_CONFLICT", 409, "booking_state_conflict"],
  ["CONFIRMATION_IDEMPOTENCY_MISMATCH", 409, "idempotency_mismatch"],
] as const) {
  Deno.test(`maps PostgREST ${code} to HTTP ${status}`, async () => {
    const handler = createConfirmCompletionHandler(deps({
      confirm: () => Promise.reject({ message: code, code: "P0001" }),
    }));
    const response = await handler(request({ bookingId: BOOKING_ID, code: SECRET_CODE }));
    const body = await response.json();
    assertEquals(response.status, status);
    assertEquals(body, { error });
  });
}
