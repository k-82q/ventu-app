import { assertEquals } from "jsr:@std/assert@1";
import { checkExpoReceipts, sendExpoPush } from "../outbox-worker/expo.ts";
import { processOutboxEvent } from "../outbox-worker/worker.ts";
import {
  resendIdempotencyKey,
  sendResendEmail,
} from "../outbox-worker/resend.ts";
import { renderBookingTemplate } from "../outbox-worker/templates.ts";

const EVENT_ID = "81000000-0000-4000-8000-000000000001";
const TOKEN_ID = "82000000-0000-4000-8000-000000000002";
const SECOND_TOKEN_ID = "82000000-0000-4000-8000-000000000003";
const TICKET_ID = "ticket-1";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

Deno.test("renders a minimal booking status template without private booking data", () => {
  assertEquals(
    renderBookingTemplate("booking.status_changed", {
      booking_id: "83000000-0000-4000-8000-000000000003",
      to_status: "accepted",
    }),
    {
      kind: "booking",
      title: "Solicitud aceptada",
      body: "Tu solicitud fue aceptada.",
      deeplink: "/reserva/83000000-0000-4000-8000-000000000003",
    },
  );
});

Deno.test("uses the es-CL copy for a new service request", () => {
  assertEquals(
    renderBookingTemplate("booking.status_changed", {
      booking_id: "83000000-0000-4000-8000-000000000003",
      to_status: "requested",
    }),
    {
      kind: "booking",
      title: "Nueva solicitud de servicio",
      body: "Tienes una nueva solicitud de servicio.",
      deeplink: "/reserva/83000000-0000-4000-8000-000000000003",
    },
  );
});

Deno.test("never sends OTP to email or push", async () => {
  const event = {
    id: EVENT_ID,
    type: "service_confirmation.requested",
    recipient_id: "83000000-0000-4000-8000-000000000003",
    channel: "email" as const,
    template_key: "service_confirmation.requested",
    payload: {
      booking_id: "83000000-0000-4000-8000-000000000003",
      confirmation_id: "83000000-0000-4000-8000-000000000004",
      expires_at: "2031-06-01T15:30:00.000Z",
    },
    attempts: 1,
    lease_token: "83000000-0000-4000-8000-000000000005",
    provider_message_id: null,
    provider_response: null,
    recipient_email: "client@example.test",
    push_tokens: [],
  };
  let sent = "";
  const store = {
    claim: () => Promise.resolve([]),
    ackSuccess: () => Promise.resolve(true),
    ackFailure: () => Promise.resolve(true),
  };
  const outcome = await processOutboxEvent(event, store, {
    sendEmail: (input) => {
      sent = input.text;
      return Promise.resolve({ kind: "delivered" as const });
    },
    sendPush: () => Promise.resolve({ kind: "failed" as const, code: "unused" }),
    checkPushReceipts: () => Promise.resolve({ kind: "delivered" as const }),
  });
  assertEquals(outcome, "delivered");
  assertEquals(sent.includes("918273"), false);
});

Deno.test("does not emit proposed templates without a producer", async () => {
  let failure = "";
  const outcome = await processOutboxEvent({
    id: EVENT_ID,
    type: "payment.notification",
    recipient_id: "83000000-0000-4000-8000-000000000003",
    channel: "in_app",
    template_key: "payment.confirmed",
    payload: {
      booking_id: "83000000-0000-4000-8000-000000000003",
      payment_id: "83000000-0000-4000-8000-000000000004",
      status: "confirmed",
    },
    attempts: 1,
    lease_token: "83000000-0000-4000-8000-000000000005",
    provider_message_id: null,
    provider_response: null,
    recipient_email: null,
    push_tokens: [],
  }, {
    claim: () => Promise.resolve([]),
    ackSuccess: () => Promise.resolve(true),
    ackFailure: (input) => {
      failure = input.errorCode;
      return Promise.resolve(true);
    },
  }, {
    sendEmail: () => Promise.reject(new Error("must not send")),
    sendPush: () => Promise.reject(new Error("must not send")),
    checkPushReceipts: () => Promise.reject(new Error("must not check")),
  });
  assertEquals(outcome, "failed");
  assertEquals(failure, "INVALID_TEMPLATE");
});

Deno.test("processes the support case notification produced by OBS-63", async () => {
  let title = "";
  const outcome = await processOutboxEvent({
    id: EVENT_ID,
    type: "support_case.notification",
    recipient_id: "83000000-0000-4000-8000-000000000003",
    channel: "in_app",
    template_key: "support.case_created",
    payload: {
      booking_id: "83000000-0000-4000-8000-000000000003",
      case_id: "83000000-0000-4000-8000-000000000004",
      status: "case_created",
    },
    attempts: 1,
    lease_token: "83000000-0000-4000-8000-000000000005",
    provider_message_id: null,
    provider_response: null,
    recipient_email: null,
    push_tokens: [],
  }, {
    claim: () => Promise.resolve([]),
    ackSuccess: (input) => {
      title = input.title ?? "";
      return Promise.resolve(true);
    },
    ackFailure: () => Promise.resolve(true),
  }, {
    sendEmail: () => Promise.reject(new Error("must not send")),
    sendPush: () => Promise.reject(new Error("must not send")),
    checkPushReceipts: () => Promise.reject(new Error("must not check")),
  });
  assertEquals(outcome, "delivered");
  assertEquals(title, "Caso de soporte creado");
});

Deno.test("uses the same Resend idempotency key for every retry", async () => {
  const keys: string[] = [];
  const fetcher: typeof fetch = (_url, init) => {
    keys.push(new Headers(init?.headers).get("Idempotency-Key") ?? "");
    return Promise.resolve(jsonResponse({ id: "email-1" }));
  };
  const input = {
    eventId: EVENT_ID,
    to: "person@example.test",
    subject: "Solicitud aceptada",
    text: "Tu solicitud fue aceptada.",
  };

  await sendResendEmail(input, {
    apiKey: "secret",
    from: "Ventu <avisos@example.test>",
  }, fetcher);
  await sendResendEmail(input, {
    apiKey: "secret",
    from: "Ventu <avisos@example.test>",
  }, fetcher);

  assertEquals(keys, [
    resendIdempotencyKey(EVENT_ID),
    resendIdempotencyKey(EVENT_ID),
  ]);
  assertEquals(keys[0], `outbox/${EVENT_ID}`);
});

Deno.test("classifies Resend 429 as retryable and does not expose its response", async () => {
  const result = await sendResendEmail(
    {
      eventId: EVENT_ID,
      to: "person@example.test",
      subject: "Subject",
      text: "Body",
    },
    { apiKey: "secret", from: "from@example.test" },
    () => Promise.resolve(jsonResponse({ message: "provider detail" }, 429)),
  );

  assertEquals(result, { kind: "retry", code: "RESEND_UNAVAILABLE" });
});

Deno.test("retries a concurrent Resend idempotency request", async () => {
  const result = await sendResendEmail(
    {
      eventId: EVENT_ID,
      to: "person@example.test",
      subject: "Subject",
      text: "Body",
    },
    { apiKey: "secret", from: "from@example.test" },
    () =>
      Promise.resolve(jsonResponse({
        name: "concurrent_idempotent_requests",
        message: "provider detail",
      }, 409)),
  );

  assertEquals(result, {
    kind: "retry",
    code: "RESEND_IDEMPOTENCY_IN_PROGRESS",
  });
});

Deno.test("fails permanently when Resend is not configured", async () => {
  const result = await sendResendEmail(
    {
      eventId: EVENT_ID,
      to: "person@example.test",
      subject: "Subject",
      text: "Body",
    },
    { apiKey: "", from: "" },
    () => Promise.reject(new Error("must not call")),
  );

  assertEquals(result, { kind: "failed", code: "RESEND_NOT_CONFIGURED" });
});

Deno.test("records Expo ticket acceptance without claiming physical delivery", async () => {
  const result = await sendExpoPush(
    {
      title: "Solicitud aceptada",
      body: "Tu solicitud fue aceptada.",
      data: { bookingId: "83000000-0000-4000-8000-000000000003" },
      tokens: [{ id: TOKEN_ID, expoToken: "ExponentPushToken[valid]" }],
    },
    {},
    () =>
      Promise.resolve(
        jsonResponse({ data: [{ status: "ok", id: TICKET_ID }] }),
      ),
  );

  assertEquals(result, {
    kind: "accepted",
    tickets: [{ tokenId: TOKEN_ID, ticketId: TICKET_ID }],
    invalidTokenIds: [],
  });
});

Deno.test("preserves accepted tickets while classifying invalid, retryable and unknown Expo items", async () => {
  const result = await sendExpoPush(
    {
      title: "Title",
      body: "Body",
      data: {},
      tokens: [
        { id: TOKEN_ID, expoToken: "ExponentPushToken[valid]" },
        { id: SECOND_TOKEN_ID, expoToken: "ExponentPushToken[retry]" },
        {
          id: "82000000-0000-4000-8000-000000000004",
          expoToken: "ExponentPushToken[unknown]",
        },
      ],
    },
    {},
    () =>
      Promise.resolve(jsonResponse({
        data: [
          { status: "ok", id: TICKET_ID },
          { status: "error", details: { error: "MessageRateExceeded" } },
          { status: "error", message: "unclassified" },
        ],
      })),
  );

  assertEquals(result, {
    kind: "accepted",
    tickets: [{ tokenId: TOKEN_ID, ticketId: TICKET_ID }],
    invalidTokenIds: [],
    retryTokenIds: [SECOND_TOKEN_ID],
    errorTokenIds: ["82000000-0000-4000-8000-000000000004"],
  });
});

Deno.test("does not call unknown individual ticket errors no-device", async () => {
  const result = await sendExpoPush(
    {
      title: "Title",
      body: "Body",
      data: {},
      tokens: [{ id: TOKEN_ID, expoToken: "ExponentPushToken[unknown]" }],
    },
    {},
    () =>
      Promise.resolve(
        jsonResponse({ data: [{ status: "error", message: "unknown" }] }),
      ),
  );

  assertEquals(result, {
    kind: "failed",
    code: "EXPO_TICKET_UNKNOWN",
    invalidTokenIds: [],
  });
});

Deno.test("preserves every token across a successful and transient 101-device batch", async () => {
  const tokens = Array.from({ length: 101 }, (_, index) => ({
    id: `82000000-0000-4000-8000-${String(index + 10).padStart(12, "0")}`,
    expoToken: `ExponentPushToken[${index}]`,
  }));
  let calls = 0;
  const result = await sendExpoPush(
    { title: "Title", body: "Body", data: {}, tokens },
    {},
    (_url, init) => {
      calls++;
      const size = JSON.parse(String(init?.body)).length;
      return Promise.resolve(
        size === 100
          ? jsonResponse({
            data: Array.from(
              { length: 100 },
              (_, index) => ({ status: "ok", id: `ticket-${index}` }),
            ),
          })
          : jsonResponse({ error: "rate limited" }, 429),
      );
    },
  );

  assertEquals(calls, 2);
  assertEquals(result.kind, "accepted");
  if (result.kind === "accepted") {
    assertEquals(result.tickets.length, 100);
    assertEquals(result.retryTokenIds, [tokens[100].id]);
  }
});

Deno.test("records all tokens when 101-device batches have no accepted tickets", async () => {
  const tokens = Array.from({ length: 101 }, (_, index) => ({
    id: `83000000-0000-4000-8000-${String(index + 10).padStart(12, "0")}`,
    expoToken: `ExponentPushToken[${index}]`,
  }));
  const result = await sendExpoPush(
    { title: "Title", body: "Body", data: {}, tokens },
    {},
    (_url, init) => {
      const size = JSON.parse(String(init?.body)).length;
      return Promise.resolve(
        size === 100
          ? jsonResponse({
            data: Array.from(
              { length: 100 },
              () => ({
                status: "error",
                details: { error: "MessageRateExceeded" },
              }),
            ),
          })
          : jsonResponse({ data: [{ status: "error", message: "unknown" }] }),
      );
    },
  );

  assertEquals(result.kind, "retry");
  if (result.kind === "retry") {
    assertEquals(result.retryTokenIds?.length, 100);
    assertEquals(result.errorTokenIds, [tokens[100].id]);
  }
});

Deno.test("marks a DeviceNotRegistered push ticket permanent and identifies its token", async () => {
  const result = await sendExpoPush(
    {
      title: "Title",
      body: "Body",
      data: {},
      tokens: [{ id: TOKEN_ID, expoToken: "ExponentPushToken[invalid]" }],
    },
    {},
    () =>
      Promise.resolve(jsonResponse({
        data: [{
          status: "error",
          message: "not registered",
          details: { error: "DeviceNotRegistered" },
        }],
      })),
  );

  assertEquals(result, {
    kind: "failed",
    code: "PUSH_NO_REGISTERED_DEVICE",
    invalidTokenIds: [TOKEN_ID],
  });
});

Deno.test("classifies Expo 5xx as retryable", async () => {
  const result = await sendExpoPush(
    {
      title: "Title",
      body: "Body",
      data: {},
      tokens: [{ id: TOKEN_ID, expoToken: "ExponentPushToken[valid]" }],
    },
    {},
    () => Promise.resolve(jsonResponse({ errors: [] }, 503)),
  );

  assertEquals(result, { kind: "retry", code: "EXPO_UNAVAILABLE" });
});

Deno.test("completes push only after a successful Expo receipt", async () => {
  const result = await checkExpoReceipts(
    [{ tokenId: TOKEN_ID, ticketId: TICKET_ID }],
    {},
    () =>
      Promise.resolve(
        jsonResponse({ data: { [TICKET_ID]: { status: "ok" } } }),
      ),
  );

  assertEquals(result, { kind: "delivered", invalidTokenIds: [] });
});

Deno.test("retries when an Expo receipt is not available yet", async () => {
  const result = await checkExpoReceipts(
    [{ tokenId: TOKEN_ID, ticketId: TICKET_ID }],
    {},
    () => Promise.resolve(jsonResponse({ data: {} })),
  );

  assertEquals(result, { kind: "retry", code: "PUSH_RECEIPT_PENDING" });
});

Deno.test("invalidates an unregistered token reported by an Expo receipt", async () => {
  const result = await checkExpoReceipts(
    [{ tokenId: TOKEN_ID, ticketId: TICKET_ID }],
    {},
    () =>
      Promise.resolve(jsonResponse({
        data: {
          [TICKET_ID]: {
            status: "error",
            details: { error: "DeviceNotRegistered" },
          },
        },
      })),
  );

  assertEquals(result, {
    kind: "failed",
    code: "PUSH_NO_REGISTERED_DEVICE",
    invalidTokenIds: [TOKEN_ID],
  });
});

Deno.test("requests a new push send after a rate-limited Expo receipt", async () => {
  const result = await checkExpoReceipts(
    [{ tokenId: TOKEN_ID, ticketId: TICKET_ID }],
    {},
    () =>
      Promise.resolve(jsonResponse({
        data: {
          [TICKET_ID]: {
            status: "error",
            details: { error: "MessageRateExceeded" },
          },
        },
      })),
  );

  assertEquals(result, {
    kind: "resend",
    tokenIds: [TOKEN_ID],
    invalidTokenIds: [],
  });
});

Deno.test("mixed Expo receipts resend only failed devices and remove invalid ones", async () => {
  const result = await checkExpoReceipts(
    [
      { tokenId: TOKEN_ID, ticketId: TICKET_ID },
      { tokenId: SECOND_TOKEN_ID, ticketId: "ticket-2" },
    ],
    {},
    () =>
      Promise.resolve(jsonResponse({
        data: {
          [TICKET_ID]: {
            status: "error",
            details: { error: "DeviceNotRegistered" },
          },
          "ticket-2": {
            status: "error",
            details: { error: "MessageRateExceeded" },
          },
        },
      })),
  );

  assertEquals(result, {
    kind: "resend",
    tokenIds: [SECOND_TOKEN_ID],
    invalidTokenIds: [TOKEN_ID],
  });
});

Deno.test("mixed delivered and rate-limited receipts resend only the rate-limited device", async () => {
  const result = await checkExpoReceipts(
    [
      { tokenId: TOKEN_ID, ticketId: TICKET_ID },
      { tokenId: SECOND_TOKEN_ID, ticketId: "ticket-2" },
    ],
    {},
    () =>
      Promise.resolve(jsonResponse({
        data: {
          [TICKET_ID]: { status: "ok" },
          "ticket-2": {
            status: "error",
            details: { error: "MessageRateExceeded" },
          },
        },
      })),
  );

  assertEquals(result, {
    kind: "resend",
    tokenIds: [SECOND_TOKEN_ID],
    invalidTokenIds: [],
  });
});

Deno.test("mixed delivered and unknown receipts retain a controlled error", async () => {
  const result = await checkExpoReceipts(
    [
      { tokenId: TOKEN_ID, ticketId: TICKET_ID },
      { tokenId: SECOND_TOKEN_ID, ticketId: "ticket-2" },
    ],
    {},
    () =>
      Promise.resolve(jsonResponse({
        data: {
          [TICKET_ID]: { status: "ok" },
          "ticket-2": { status: "error", message: "unknown receipt" },
        },
      })),
  );

  assertEquals(result, {
    kind: "delivered",
    invalidTokenIds: [],
    errorCode: "PUSH_RECEIPT_UNKNOWN",
    errorTokenIds: [SECOND_TOKEN_ID],
  });
});

Deno.test("mixed delivered and permanent receipt errors retain rejected token", async () => {
  const result = await checkExpoReceipts(
    [
      { tokenId: TOKEN_ID, ticketId: TICKET_ID },
      { tokenId: SECOND_TOKEN_ID, ticketId: "ticket-2" },
    ],
    {},
    () =>
      Promise.resolve(jsonResponse({
        data: {
          [TICKET_ID]: { status: "ok" },
          "ticket-2": { status: "error", details: { error: "MessageTooBig" } },
        },
      })),
  );

  assertEquals(result, {
    kind: "delivered",
    invalidTokenIds: [],
    errorCode: "PUSH_RECEIPT_REJECTED",
    errorTokenIds: [SECOND_TOKEN_ID],
  });
});
