import { isEmittableTemplate, renderTemplate } from "./templates.ts";
import type {
  ClaimedOutboxEvent,
  DeliveryResult,
  OutboxStore,
  PushTicket,
  PushTicketResult,
  WorkerTransports,
} from "./types.ts";

export type WorkerOutcome =
  | "delivered"
  | "accepted"
  | "retried"
  | "failed"
  | "technical_error";

function ticketsFrom(event: ClaimedOutboxEvent): PushTicket[] | null {
  const tickets = event.provider_response?.tickets;
  if (!Array.isArray(tickets)) return null;
  const valid = tickets.every((ticket) =>
    typeof ticket?.tokenId === "string" && typeof ticket?.ticketId === "string"
  );
  return valid ? tickets : null;
}

async function fail(
  event: ClaimedOutboxEvent,
  store: OutboxStore,
  code: string,
  permanent: boolean,
  invalidTokenIds: string[] = [],
  retryTokenIds: string[] = [],
  errorTokenIds: string[] = [],
): Promise<WorkerOutcome> {
  const acknowledged = await store.ackFailure({
    eventId: event.id,
    leaseToken: event.lease_token,
    errorCode: code,
    permanent,
    invalidTokenIds,
    ...(retryTokenIds.length ? { retryTokenIds } : {}),
    ...(errorTokenIds.length ? { errorTokenIds } : {}),
  });
  return acknowledged ? (permanent ? "failed" : "retried") : "technical_error";
}

async function finish(
  event: ClaimedOutboxEvent,
  store: OutboxStore,
  result: PushTicketResult,
): Promise<WorkerOutcome> {
  if (result.kind === "retry") {
    return fail(
      event,
      store,
      result.code,
      false,
      result.invalidTokenIds ?? [],
      result.retryTokenIds ?? [],
      result.errorTokenIds ?? [],
    );
  }
  if (result.kind === "failed") {
    return fail(event, store, result.code, true, result.invalidTokenIds ?? []);
  }
  if (result.kind === "resend") {
    const acknowledged = await store.ackFailure({
      eventId: event.id,
      leaseToken: event.lease_token,
      errorCode: "PUSH_RECEIPT_RESEND",
      permanent: false,
      invalidTokenIds: result.invalidTokenIds,
      retryTokenIds: result.tokenIds,
      errorTokenIds: result.errorTokenIds,
    });
    return acknowledged ? "retried" : "technical_error";
  }
  if (result.kind === "accepted") {
    const providerResponse = {
      tickets: result.tickets,
      ...(result.retryTokenIds?.length
        ? { retryTokenIds: result.retryTokenIds }
        : {}),
      ...(result.errorTokenIds?.length
        ? { errorTokenIds: result.errorTokenIds }
        : {}),
      ...(result.errorTokenIds?.length
        ? { errorCode: "EXPO_TICKET_UNKNOWN" }
        : {}),
    };
    const ok = await store.ackSuccess({
      eventId: event.id,
      leaseToken: event.lease_token,
      providerMessageId: result.tickets[0]?.ticketId,
      providerResponse,
      awaitReceipt: true,
      invalidTokenIds: result.invalidTokenIds,
    });
    return ok ? "accepted" : "technical_error";
  }
  const pendingRetryTokenIds = event.provider_response?.retryTokenIds ?? [];
  if (pendingRetryTokenIds.length) {
    const retried = await store.ackFailure({
      eventId: event.id,
      leaseToken: event.lease_token,
      errorCode: "PUSH_RECEIPT_RESEND",
      permanent: false,
      invalidTokenIds: result.invalidTokenIds ?? [],
      retryTokenIds: pendingRetryTokenIds,
    });
    return retried ? "retried" : "technical_error";
  }
  const ok = await store.ackSuccess({
    eventId: event.id,
    leaseToken: event.lease_token,
    providerMessageId: result.providerMessageId,
    invalidTokenIds: result.invalidTokenIds ?? [],
    providerResponse: result.errorCode || result.errorTokenIds?.length
      ? {
        tickets: ticketsFrom(event) ?? [],
        errorTokenIds: [
          ...(event.provider_response?.errorTokenIds ?? []),
          ...(result.errorTokenIds ?? []),
        ],
        errorCode: result.errorCode,
      }
      : undefined,
  });
  return ok ? "delivered" : "technical_error";
}

export async function processOutboxEvent(
  event: ClaimedOutboxEvent,
  store: OutboxStore,
  transports: WorkerTransports,
): Promise<WorkerOutcome> {
  let template;
  try {
    if (!isEmittableTemplate(event.template_key)) throw new Error("NO_PRODUCER");
    template = renderTemplate(event.template_key, event.payload, event.channel);
  } catch (_error) {
    return fail(event, store, "INVALID_TEMPLATE", true);
  }
  if (event.channel === "in_app") {
    const ok = await store.ackSuccess({
      eventId: event.id,
      leaseToken: event.lease_token,
      ...template,
    });
    return ok ? "delivered" : "technical_error";
  }
  if (event.channel === "email") {
    if (!event.recipient_email) {
      return fail(event, store, "EMAIL_RECIPIENT_MISSING", true);
    }
    return finish(
      event,
      store,
      await transports.sendEmail({
        eventId: event.id,
        to: event.recipient_email,
        subject: template.title,
        text: template.body,
      }),
    );
  }
  const tickets = ticketsFrom(event);
  const retryTokenIds = event.provider_response?.retryTokenIds;
  const tokens = Array.isArray(retryTokenIds)
    ? event.push_tokens.filter((token) => retryTokenIds.includes(token.id))
    : event.push_tokens;
  const result: DeliveryResult | PushTicketResult = tickets
    ? await transports.checkPushReceipts(tickets)
    : await transports.sendPush({
      title: template.title,
      body: template.body,
      // OBS-42: el cliente navega con `data.deeplink` al tocar el push, no
      // con `bookingId` solo — sin esto el tap no abría ninguna ruta.
      data: { deeplink: template.deeplink, bookingId: event.payload.booking_id },
      tokens,
    });
  return finish(event, store, result);
}

function response(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function createOutboxHandler(deps: {
  store: OutboxStore;
  transports: WorkerTransports;
  workerToken: string;
}) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") {
      return response({ ok: false, error: "INVALID_METHOD" }, 405);
    }
    if (!deps.workerToken) {
      return response({ ok: false, error: "WORKER_NOT_CONFIGURED" }, 503);
    }
    if (request.headers.get("Authorization") !== `Bearer ${deps.workerToken}`) {
      return response({ ok: false, error: "UNAUTHENTICATED" }, 401);
    }
    try {
      await deps.store.redactExpiredConfirmations?.();
    } catch (_error) {
      return response({ ok: false, error: "REDACTION_FAILED" }, 500);
    }
    let events: ClaimedOutboxEvent[];
    try {
      events = await deps.store.claim();
    } catch (_error) {
      return response({ ok: false, error: "CLAIM_FAILED" }, 500);
    }
    const counts: Record<WorkerOutcome, number> = {
      delivered: 0,
      accepted: 0,
      retried: 0,
      failed: 0,
      technical_error: 0,
    };
    const outcomes = await Promise.all(events.map(async (event) => {
      try {
        return await processOutboxEvent(event, deps.store, deps.transports);
      } catch (_error) {
        return "technical_error" as const;
      }
    }));
    for (const outcome of outcomes) counts[outcome]++;
    const hasTechnicalError = counts.technical_error > 0;
    return response({
      ok: !hasTechnicalError,
      claimed: events.length,
      ...counts,
    }, hasTechnicalError ? 500 : 200);
  };
}
