import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import { renderTemplate } from "../outbox-worker/templates.ts";

const BOOKING_ID = "52000000-0000-4000-8000-000000000001";

Deno.test("renderTemplate dispatches service_confirmation.* to its own renderer", () => {
  const template = renderTemplate("service_confirmation.requested", {
    booking_id: BOOKING_ID,
    code: "918273",
  });
  assertEquals(template.deeplink, `/reserva/${BOOKING_ID}`);
  assert(template.body.includes("918273"));
});

Deno.test("renderTemplate still dispatches booking.* to the existing renderer", () => {
  const template = renderTemplate("booking.status_changed", {
    booking_id: BOOKING_ID,
    to_status: "accepted",
  });
  assertEquals(template.deeplink, `/reserva/${BOOKING_ID}`);
});

Deno.test("renderTemplate rejects a service_confirmation payload missing the code", () => {
  assertThrows(() => renderTemplate("service_confirmation.requested", { booking_id: BOOKING_ID }));
});
