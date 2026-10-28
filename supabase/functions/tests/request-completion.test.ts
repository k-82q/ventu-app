import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  createRequestCompletionHandler,
  type RequestConfirmationInput,
} from "../request-completion/index.ts";

const ACTOR_ID = "41000000-0000-4000-8000-000000000001";
const BOOKING_ID = "52000000-0000-4000-8000-000000000001";
const SECRET_CODE = "918273";

const result = { confirmationId: "60000000-0000-4000-8000-000000000001", expiresAt: "2031-06-01T15:30:00.000Z" };

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/request-completion", {
    method: "POST",
    headers: { Authorization: "Bearer token", "Idempotency-Key": "key-1", ...headers },
    body: JSON.stringify(body),
  });
}

function deps(requestConfirmation = (_input: RequestConfirmationInput) => Promise.resolve(result)) {
  return {
    verifyActor: () => Promise.resolve(ACTOR_ID),
    generateCode: () => SECRET_CODE,
    hash: (input: string) => Promise.resolve(`hash-of-${input}`),
    encrypt: (input: string) => Promise.resolve(`ciphertext-of-${input}`),
    requestConfirmation,
  };
}

Deno.test("forwards the public contract and derives actor from the verified JWT", async () => {
  let received: RequestConfirmationInput | undefined;
  const handler = createRequestCompletionHandler({
    ...deps((input) => {
      received = input;
      return Promise.resolve(result);
    }),
  });

  const response = await handler(request({ bookingId: BOOKING_ID }));
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body, { confirmationId: result.confirmationId, expiresAt: result.expiresAt });
  assertEquals(received?.bookingId, BOOKING_ID);
  assertEquals(received?.actorId, ACTOR_ID);
  assertEquals(received?.code, SECRET_CODE);
  assertEquals(received?.codeHash, `hash-of-${SECRET_CODE}`);
  assertEquals(received?.codeCiphertext, `ciphertext-of-${SECRET_CODE}`);
});

Deno.test("never includes the code in the HTTP response", async () => {
  const handler = createRequestCompletionHandler(deps());
  const response = await handler(request({ bookingId: BOOKING_ID }));
  const raw = await response.text();
  assertEquals(raw.includes(SECRET_CODE), false);
});

Deno.test("rejects client-supplied identity fields", async () => {
  let called = false;
  const handler = createRequestCompletionHandler({
    ...deps(() => {
      called = true;
      return Promise.resolve(result);
    }),
  });

  const response = await handler(request({ bookingId: BOOKING_ID, actorId: "attacker" }));
  assertEquals(response.status, 400);
  assertEquals(called, false);
});

Deno.test("rejects a submitted code hash as client input", async () => {
  const handler = createRequestCompletionHandler(deps());
  const response = await handler(request({ bookingId: BOOKING_ID, codeHash: "attacker-hash" }));
  assertEquals(response.status, 400);
});

Deno.test("returns 401 when the JWT does not identify an actor", async () => {
  const handler = createRequestCompletionHandler({
    ...deps(),
    verifyActor: () => Promise.resolve(null),
  });
  const response = await handler(request({ bookingId: BOOKING_ID }, { Authorization: "" }));
  assertEquals(response.status, 401);
});

for (const [code, status, error] of [
  ["BOOKING_NOT_FOUND", 404, "not_found"],
  ["BOOKING_FORBIDDEN", 403, "forbidden"],
  ["INVALID_BOOKING_STATE", 409, "invalid_booking_state"],
  ["REQUEST_IDEMPOTENCY_MISMATCH", 409, "idempotency_mismatch"],
  ["CONFIRMATION_CLOSED", 409, "confirmation_closed"],
  ["CONFIRMATION_ACTIVE", 409, "confirmation_active"],
  ["CONFIRMATION_RENEWAL_COOLDOWN", 429, "renewal_cooldown"],
  ["CONFIRMATION_RENEWAL_LIMIT", 429, "renewal_limit"],
] as const) {
  Deno.test(`maps PostgREST ${code} to HTTP ${status}`, async () => {
    const handler = createRequestCompletionHandler({
      ...deps(() => Promise.reject({ message: code, code: "P0001" })),
    });
    const response = await handler(request({ bookingId: BOOKING_ID }));
    const body = await response.json();
    assertEquals(response.status, status);
    assertEquals(body, { error });
  });
}

Deno.test("maps an unknown RPC error to a sanitized 500 without the code", async () => {
  const handler = createRequestCompletionHandler({
    ...deps(() => Promise.reject({ message: "sensitive SQL failure", code: "XX000" })),
  });
  const response = await handler(request({ bookingId: BOOKING_ID }));
  const raw = await response.text();
  assertEquals(response.status, 500);
  assert(!raw.includes(SECRET_CODE));
  assert(!raw.includes("sensitive SQL failure"));
});
