import { assertEquals } from "jsr:@std/assert@1";
import {
  type CancellationCommandInput,
  createBookingCancelHandler,
} from "../booking-cancel/index.ts";

const ACTOR_ID = "41000000-0000-4000-8000-000000000001";
const BOOKING_ID = "52000000-0000-4000-8000-000000000001";

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/booking-cancel", {
    method: "POST",
    headers: {
      Authorization: "Bearer token",
      "Idempotency-Key": "cancel-key",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function command(
  result = {
    bookingId: BOOKING_ID,
    status: "cancelled",
    paymentStatus: "refund_pending",
    refundStatus: "pending" as const,
  },
) {
  return {
    verifyActor: () => Promise.resolve(ACTOR_ID),
    cancel: (input: CancellationCommandInput) => {
      assertEquals(input.actorId, ACTOR_ID);
      return Promise.resolve(result);
    },
  };
}

Deno.test("derives the actor from the JWT and never accepts a client identity", async () => {
  const handler = createBookingCancelHandler(command());
  const response = await handler(
    request({ bookingId: BOOKING_ID, reason: "Cambio de planes" }),
  );
  assertEquals(response.status, 200);
  assertEquals((await response.json()).data.refundStatus, "pending");
  const rejected = await handler(
    request({ bookingId: BOOKING_ID, reason: "x", actorId: "attacker" }),
  );
  assertEquals(rejected.status, 400);
});

Deno.test("requires authentication and idempotency", async () => {
  const handler = createBookingCancelHandler({
    ...command(),
    verifyActor: () => Promise.resolve(null),
  });
  assertEquals(
    (await handler(
      request({ bookingId: BOOKING_ID, reason: "x" }, { Authorization: "" }),
    )).status,
    401,
  );
  assertEquals(
    (await handler(
      request({ bookingId: BOOKING_ID, reason: "x" }, {
        "Idempotency-Key": "",
      }),
    )).status,
    400,
  );
});

Deno.test("maps safe domain failures without exposing database details", async () => {
  const handler = createBookingCancelHandler({
    ...command(),
    cancel: () =>
      Promise.reject({ message: "POLICY_NOT_CONFIGURED", details: "private" }),
  });
  const response = await handler(
    request({ bookingId: BOOKING_ID, reason: "x" }),
  );
  assertEquals(response.status, 409);
  const body = await response.json();
  assertEquals(body.error.code, "POLICY_NOT_CONFIGURED");
  assertEquals(JSON.stringify(body).includes("private"), false);
});

Deno.test("advertises the Supabase client headers required by browser calls", async () => {
  const response = await createBookingCancelHandler(command())(
    new Request("http://localhost/booking-cancel", { method: "OPTIONS" }),
  );
  const allowedHeaders = new Set(
    (response.headers.get("Access-Control-Allow-Headers") ?? "")
      .split(",")
      .map((header) => header.trim().toLowerCase())
      .filter(Boolean),
  );
  for (
    const requiredHeader of [
      "authorization",
      "apikey",
      "content-type",
      "x-client-info",
      "idempotency-key",
    ]
  ) {
    assertEquals(allowedHeaders.has(requiredHeader), true);
  }
});
