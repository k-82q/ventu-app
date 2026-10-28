import { assertEquals } from "jsr:@std/assert@1";
import { createGetConfirmationCodeHandler } from "../get-confirmation-code/index.ts";

const BOOKING_ID = "52000000-0000-4000-8000-000000000001";
const CLIENT_ID = "41000000-0000-4000-8000-000000000001";
const PROVIDER_ID = "41000000-0000-4000-8000-000000000002";

function request(body: unknown = { bookingId: BOOKING_ID }, authorization = "Bearer token") {
  return new Request("http://localhost/get-confirmation-code", {
    method: "POST",
    headers: { Authorization: authorization },
    body: JSON.stringify(body),
  });
}

function handler(result: unknown, userId: string | null = CLIENT_ID) {
  return createGetConfirmationCodeHandler({
    authenticate: () => Promise.resolve(userId),
    lookup: () => Promise.resolve(result as never),
  });
}

Deno.test("allows the booking owner to read the current code and never caches it", async () => {
  const run = await handler({ kind: "available", code: "918273", expiresAt: "2031-06-01T15:30:00.000Z" });
  const response = await run(request());
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { code: "918273", expiresAt: "2031-06-01T15:30:00.000Z" });
  assertEquals(response.headers.get("Cache-Control"), "no-store");
});

Deno.test("denies the provider and other clients", async () => {
  for (const userId of [PROVIDER_ID, "41000000-0000-4000-8000-000000000003"]) {
    const run = await handler({ kind: "forbidden" }, userId);
    assertEquals((await run(request())).status, 403);
  }
});

Deno.test("denies unauthenticated callers before lookup", async () => {
  let lookedUp = false;
  const run = await createGetConfirmationCodeHandler({
    authenticate: () => Promise.resolve(null),
    lookup: () => {
      lookedUp = true;
      return Promise.resolve({ kind: "available", code: "918273", expiresAt: "2031-06-01T15:30:00.000Z" });
    },
  });
  assertEquals((await run(request({}, ""))).status, 401);
  assertEquals(lookedUp, false);
});

Deno.test("does not return expired or already-confirmed codes", async () => {
  for (const result of [{ kind: "not_available" }, { kind: "not_found" }]) {
    const run = await handler(result);
    const response = await run(request());
    assertEquals(response.status === 409 || response.status === 404, true);
    assertEquals((await response.text()).includes("918273"), false);
  }
});
