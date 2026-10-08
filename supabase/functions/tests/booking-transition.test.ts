import { assert, assertEquals } from "jsr:@std/assert@1";
import { createBookingTransitionHandler, type TransitionInput } from "../booking-transition/index.ts";

const ACTOR_ID = "41000000-0000-4000-8000-000000000001";
const BOOKING_ID = "52000000-0000-4000-8000-000000000001";

const result = {
  id: BOOKING_ID,
  status: "accepted",
  payment_status: "not_started",
  confirmation_status: "not_requested",
  amount_clp: 12000,
  scheduled_at: "2031-06-01T15:00:00.000Z",
} as const;

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/booking-transition", {
    method: "POST",
    headers: { Authorization: "Bearer token", "Idempotency-Key": "key-1", ...headers },
    body: JSON.stringify(body),
  });
}

function deps(transition = (_input: TransitionInput) => Promise.resolve(result)) {
  return {
    verifyActor: () => Promise.resolve(ACTOR_ID),
    transition,
  };
}

Deno.test("forwards the public contract and derives actor from the verified JWT", async () => {
  let received: TransitionInput | undefined;
  const handler = createBookingTransitionHandler({
    ...deps((input) => {
      received = input;
      return Promise.resolve(result);
    }),
  });

  const response = await handler(request({
    bookingId: BOOKING_ID,
    expectedStatus: "requested",
    to: "accepted",
  }));

  assertEquals(response.status, 200);
  assertEquals(received, {
    actorId: ACTOR_ID,
    bookingId: BOOKING_ID,
    expectedStatus: "requested",
    to: "accepted",
    idempotencyKey: "key-1",
  });
});

Deno.test("rejects client-supplied identity fields", async () => {
  let called = false;
  const handler = createBookingTransitionHandler({
    ...deps(() => {
      called = true;
      return Promise.resolve(result);
    }),
  });

  const response = await handler(request({
    bookingId: BOOKING_ID,
    expectedStatus: "requested",
    to: "accepted",
    actorId: "attacker",
  }));

  assertEquals(response.status, 400);
  assertEquals(called, false);
});

Deno.test("rejects snake-case identity fields too", async () => {
  const handler = createBookingTransitionHandler(deps());
  const response = await handler(request({
    bookingId: BOOKING_ID,
    expectedStatus: "requested",
    to: "accepted",
    actor_id: "attacker",
  }));
  assertEquals(response.status, 400);
});

Deno.test("returns 401 when the JWT does not identify an actor", async () => {
  const handler = createBookingTransitionHandler({
    verifyActor: () => Promise.resolve(null),
    transition: deps().transition,
  });

  const response = await handler(request({
    bookingId: BOOKING_ID,
    expectedStatus: "requested",
    to: "accepted",
  }, { Authorization: "" }));

  assertEquals(response.status, 401);
});

for (const [code, status] of [
  ["BOOKING_NOT_FOUND", 404],
  ["BOOKING_FORBIDDEN", 403],
  ["INVALID_TRANSITION", 409],
  ["BOOKING_STATE_CONFLICT", 409],
  ["unexpected database failure", 500],
] as const) {
  Deno.test(`maps ${code} to HTTP ${status}`, async () => {
    const handler = createBookingTransitionHandler({
      ...deps(() => Promise.reject(new Error(code))),
    });
    const response = await handler(request({
      bookingId: BOOKING_ID,
      expectedStatus: "requested",
      to: "accepted",
    }));
    assertEquals(response.status, status);
    const body = await response.json();
    assert(body.ok === false);
  });
}
