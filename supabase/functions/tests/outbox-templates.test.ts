import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import {
  isEmittableTemplate,
  renderServiceConfirmationByChannel,
  renderTemplate,
} from "../outbox-worker/templates.ts";

const BOOKING_ID = "52000000-0000-4000-8000-000000000001";

Deno.test("renderTemplate dispatches service_confirmation.* to its own renderer", () => {
  const template = renderServiceConfirmationByChannel("in_app", {
    booking_id: BOOKING_ID,
    confirmation_id: "52000000-0000-4000-8000-000000000002",
    expires_at: "2031-06-01T15:30:00.000Z",
  });
  assertEquals(template.deeplink, `/reserva/${BOOKING_ID}`);
  assertEquals(template.body, "Tienes una confirmación pendiente. Abre la app para continuar.");
});

Deno.test("rejects confirmation payloads that contain a code", () => {
  assertThrows(() => renderServiceConfirmationByChannel("in_app", {
    booking_id: BOOKING_ID,
    confirmation_id: "52000000-0000-4000-8000-000000000002",
    code: "918273",
    expires_at: "2031-06-01T15:30:00.000Z",
  }));
});

Deno.test("renders OTP-free service confirmation notices for email and push", () => {
  const payload = {
    booking_id: BOOKING_ID,
    confirmation_id: "52000000-0000-4000-8000-000000000002",
    expires_at: "2031-06-01T15:30:00.000Z",
  };
  for (const channel of ["email", "push"] as const) {
    const template = renderServiceConfirmationByChannel(channel, payload);
    assertEquals(template.body, "Tienes una confirmación pendiente. Abre la app para continuar.");
    assertEquals("code" in template ? template.code : undefined, undefined);
  }
});

Deno.test("renderTemplate still dispatches booking.* to the existing renderer", () => {
  const template = renderTemplate("booking.status_changed", {
    booking_id: BOOKING_ID,
    to_status: "accepted",
  });
  assertEquals(template.deeplink, `/reserva/${BOOKING_ID}`);
});

Deno.test("renders every status-backed booking catalog row", () => {
  const copy = {
    requested: "Tienes una nueva solicitud de servicio.",
    accepted: "Tu solicitud fue aceptada.",
    completion_requested: "Tu maestro solicitó confirmar el término del servicio.",
    completed: "El servicio fue confirmado.",
    rejected: "La solicitud de reserva fue rechazada.",
    cancelled: "La reserva fue cancelada.",
  } as const;
  for (const [status, body] of Object.entries(copy)) {
    assertEquals(
      renderTemplate("booking.status_changed", {
        booking_id: BOOKING_ID,
        to_status: status,
      }).body,
      body,
    );
  }
});

Deno.test("renderTemplate rejects a service_confirmation payload missing the code", () => {
  assertThrows(() => renderTemplate("service_confirmation.requested", { booking_id: BOOKING_ID }));
});

Deno.test("renderTemplate dispatches payment_reconciliation.* without requiring a deeplink", () => {
  const template = renderTemplate("payment_reconciliation.divergence", {
    report_id: "report-1",
    divergence_count: 3,
  });
  assertEquals(template.kind, "system");
  assertEquals(template.deeplink, undefined);
  assert(template.body.includes("3"));
});

Deno.test("renderTemplate rejects a payment_reconciliation payload with a non-numeric count", () => {
  assertThrows(() =>
    renderTemplate("payment_reconciliation.divergence", { report_id: "report-1", divergence_count: "3" })
  );
});

Deno.test("isEmittableTemplate allows payment_reconciliation.divergence (OBS-76 has a real producer)", () => {
  assertEquals(isEmittableTemplate("payment_reconciliation.divergence"), true);
});

Deno.test("rejects invalid booking UUIDs and deep-link injection", () => {
  assertThrows(() => renderTemplate("booking.status_changed", {
    booking_id: "../../perfil",
    to_status: "accepted",
  }));
  assertThrows(() => renderServiceConfirmationByChannel("in_app", {
    booking_id: BOOKING_ID,
    confirmation_id: "not-a-uuid",
    code: "918273",
    expires_at: "2031-06-01T15:30:00.000Z",
  }));
});

Deno.test("rejects OTP in non-in-app payloads", () => {
  assertThrows(() => renderServiceConfirmationByChannel("email", {
    booking_id: BOOKING_ID,
    confirmation_id: "52000000-0000-4000-8000-000000000002",
    code: "918273",
    expires_at: "2031-06-01T15:30:00.000Z",
  }));
});

Deno.test("does not render an expired OTP in-app", () => {
  assertThrows(() => renderServiceConfirmationByChannel("in_app", {
    booking_id: BOOKING_ID,
    confirmation_id: "52000000-0000-4000-8000-000000000002",
    code: "918273",
    expires_at: "2020-06-01T15:30:00.000Z",
  }));
});

Deno.test("renders proposed catalog rows without enabling their emission", () => {
  assertEquals(renderTemplate("booking.reminder", {
    booking_id: BOOKING_ID,
    scheduled_at: "2031-06-01T15:30:00.000Z",
    slot_label: "lunes 1 de junio a las 15:30",
  }).body, "Recuerda tu servicio el lunes 1 de junio a las 15:30.");
  assertEquals(renderTemplate("payment.confirmed", {
    booking_id: BOOKING_ID,
    payment_id: "52000000-0000-4000-8000-000000000003",
    status: "confirmed",
  }).body, "Tu pago fue confirmado.");
  assertEquals(renderTemplate("payment.failed", {
    booking_id: BOOKING_ID,
    payment_id: "52000000-0000-4000-8000-000000000003",
    status: "failed",
  }).body, "No pudimos confirmar tu pago.");
  assertEquals(renderTemplate("payment.refunded", {
    booking_id: BOOKING_ID,
    payment_id: "52000000-0000-4000-8000-000000000003",
    status: "refunded",
  }).body, "Tu pago fue reembolsado.");
  assertEquals(renderTemplate("service_confirmation.confirmed", {
    booking_id: BOOKING_ID,
    confirmation_id: "52000000-0000-4000-8000-000000000002",
    expires_at: "2031-06-01T15:30:00.000Z",
  }).body, "La confirmación del servicio fue registrada.");
  for (const state of ["expired", "locked"] as const) {
    assertEquals(renderTemplate(`service_confirmation.${state}`, {
      booking_id: BOOKING_ID,
      confirmation_id: "52000000-0000-4000-8000-000000000002",
      expires_at: "2031-06-01T15:30:00.000Z",
    }).body, "El código expiró o quedó bloqueado. Solicita una nueva confirmación.");
  }
  assertEquals(renderTemplate("support.case_created", {
    booking_id: BOOKING_ID,
    case_id: "52000000-0000-4000-8000-000000000003",
    status: "case_created",
  }).body, "Se creó un caso de soporte para tu reserva.");
  for (const state of ["responded", "resolved"] as const) {
    assertEquals(renderTemplate(`support.${state}`, {
      booking_id: BOOKING_ID,
      case_id: "52000000-0000-4000-8000-000000000003",
      status: state,
    }).body.includes("soporte"), true);
  }
  assertEquals(renderTemplate("payment.released", {
    booking_id: BOOKING_ID,
    payment_id: "52000000-0000-4000-8000-000000000003",
    status: "released",
  }).body, "El pago del servicio fue liberado.");
  assertEquals(isEmittableTemplate("booking.reminder"), false);
  assertEquals(isEmittableTemplate("payment.confirmed"), false);
  assertEquals(isEmittableTemplate("support.case_created"), true);
});

Deno.test("rejects undeclared template keys that only reuse a valid suffix", () => {
  const payload = {
    booking_id: BOOKING_ID,
    payment_id: "52000000-0000-4000-8000-000000000003",
    status: "confirmed",
  };
  assertThrows(() => renderTemplate("payment.unknown.confirmed", payload));
  assertThrows(() => renderTemplate("service_confirmation.unknown.confirmed", {
    booking_id: BOOKING_ID,
    confirmation_id: "52000000-0000-4000-8000-000000000002",
  }));
  assertThrows(() => renderTemplate("support.unknown.resolved", {
    booking_id: BOOKING_ID,
    case_id: "52000000-0000-4000-8000-000000000003",
    status: "resolved",
  }));
});
