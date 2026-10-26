import { assertEquals, assertFalse, assertStringIncludes } from "jsr:@std/assert@1";
import { createBookingCreateHandler } from "../booking-create/index.ts";

Deno.test("booking-create answers OPTIONS without JWT", async () => {
  let verified = false;
  const handler = createBookingCreateHandler(() => {
    verified = true;
    throw new Error("OPTIONS must not authenticate");
  });

  const response = await handler(new Request("http://localhost/booking-create", {
    method: "OPTIONS",
    headers: {
      Origin: "http://localhost:8081",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "authorization, apikey, content-type, x-client-info, idempotency-key",
    },
  }));

  assertEquals(response.status, 204);
  assertEquals(response.headers.get("access-control-allow-origin"), "*");
  assertEquals(response.headers.get("access-control-allow-methods"), "POST, OPTIONS");
  const allowedHeaders = response.headers.get("access-control-allow-headers") ?? "";
  assertStringIncludes(allowedHeaders, "x-client-info");
  assertStringIncludes(allowedHeaders, "idempotency-key");
  assertFalse(verified);
  assertEquals(await response.text(), "");
});

Deno.test("booking-create keeps POST authentication mandatory", async () => {
  let verified = false;
  const handler = createBookingCreateHandler(() => {
    verified = true;
    throw new Error("JWT verifier must not run without a bearer token");
  });

  const response = await handler(new Request("http://localhost/booking-create", {
    method: "POST",
    body: JSON.stringify({ serviceId: "service", scheduledAt: "2031-06-01T15:00:00.000Z" }),
  }));
  const body = await response.json();

  assertEquals(response.status, 401);
  assertEquals(body.error.code, "UNAUTHORIZED");
  assertFalse(verified);
});
