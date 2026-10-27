import { assertEquals } from "jsr:@std/assert@1";
import {
  createBookingPermissionsHandler,
  type BookingPermission,
  type PermissionsInput,
} from "../booking-permissions/index.ts";

const ACTOR_ID = "41000000-0000-4000-8000-000000000001";
const BOOKING_ID = "52000000-0000-4000-8000-000000000001";
const item: BookingPermission = {
  bookingId: BOOKING_ID,
  status: "requested",
  allowedTransitions: ["accepted", "rejected"],
};

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/booking-permissions", {
    method: "POST",
    headers: { Authorization: "Bearer token", ...headers },
    body: JSON.stringify(body),
  });
}

function deps(permissions = (_input: PermissionsInput) => Promise.resolve([item])) {
  return { verifyActor: () => Promise.resolve(ACTOR_ID), permissions };
}

Deno.test("returns the minimum envelope and derives actor from JWT", async () => {
  let received: PermissionsInput | undefined;
  const handler = createBookingPermissionsHandler({
    ...deps((input) => {
      received = input;
      return Promise.resolve([item]);
    }),
  });
  const response = await handler(request({ bookingIds: [BOOKING_ID] }));
  assertEquals(response.status, 200);
  assertEquals(received, { actorId: ACTOR_ID, bookingIds: [BOOKING_ID] });
  assertEquals(await response.json(), { ok: true, data: { items: [item] } });
});

Deno.test("answers CORS preflight with the command headers", async () => {
  const handler = createBookingPermissionsHandler({
    verifyActor: () => Promise.reject(new Error("OPTIONS must not authenticate")),
  });
  const response = await handler(new Request("http://localhost/booking-permissions", {
    method: "OPTIONS",
    headers: {
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "authorization, x-client-info, apikey, content-type, idempotency-key",
    },
  }));
  const allowedHeaders = response.headers.get("Access-Control-Allow-Headers") ?? "";

  assertEquals(response.status, 204);
  assertEquals(allowedHeaders.includes("x-client-info"), true);
  assertEquals(allowedHeaders.includes("idempotency-key"), true);
});

Deno.test("rejects identity fields and more than 100 IDs", async () => {
  const handler = createBookingPermissionsHandler(deps());
  assertEquals((await handler(request({ bookingIds: [BOOKING_ID], actorId: ACTOR_ID }))).status, 400);
  const ids = Array.from({ length: 101 }, (_, index) => `${BOOKING_ID.slice(0, -4)}${index.toString(16).padStart(4, '0')}`);
  assertEquals((await handler(request({ bookingIds: ids }))).status, 400);
});

Deno.test("requires a verified JWT", async () => {
  const handler = createBookingPermissionsHandler({ ...deps(), verifyActor: () => Promise.resolve(null) });
  assertEquals((await handler(request({ bookingIds: [BOOKING_ID] }, { Authorization: "" }))).status, 401);
});

Deno.test("sanitizes RPC failures", async () => {
  const handler = createBookingPermissionsHandler({
    ...deps(() => Promise.reject(new Error("private SQL details"))),
  });
  const response = await handler(request({ bookingIds: [BOOKING_ID] }));
  assertEquals(response.status, 500);
  assertEquals(await response.json(), {
    ok: false,
    error: { code: "PERMISSIONS_FAILED", message: "No se pudieron cargar los permisos." },
  });
});
