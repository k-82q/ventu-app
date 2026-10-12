// OBS-59 (dedupe) + OBS-60 (convergencia). Puro en sus decisiones; la I/O entra
// por `ProcessDependencies` para poder probarlo sin una base de datos real.

import { nextPaymentStatus, type PaymentLedgerStatus } from "./reducer.ts";
import type { MappedEvent } from "./event-mapping.ts";
import type { EventRow, FinalizeParams, PaymentRow } from "./store.ts";

export type ProcessDependencies = {
  findEventByExternalId: (externalEventId: string) => Promise<EventRow | null>;
  findPaymentByReference: (pspReference: string) => Promise<PaymentRow | null>;
  findPaymentById: (paymentId: string) => Promise<PaymentRow | null>;
  insertPendingEvent: (event: MappedEvent & { paymentId: string | null }) => Promise<string>;
  finalizeEvent: (eventId: string, params: FinalizeParams) => Promise<void>;
  applyStatusCas: (
    paymentId: string,
    expected: PaymentLedgerStatus,
    next: PaymentLedgerStatus,
  ) => Promise<boolean>;
  insertAuditEvent: (
    paymentId: string,
    from: PaymentLedgerStatus,
    to: PaymentLedgerStatus,
    externalEventId: string,
  ) => Promise<void>;
};

export type ProcessOutcome = { httpStatus: number; result: string; status?: PaymentLedgerStatus };

const TERMINAL_RESULTS = new Set(["applied", "duplicate", "ignored_stale"]);
const MAX_CAS_ATTEMPTS = 5;

export async function processWebhookEvent(
  deps: ProcessDependencies,
  event: MappedEvent,
): Promise<ProcessOutcome> {
  const existing = await deps.findEventByExternalId(event.externalEventId);
  if (existing && TERMINAL_RESULTS.has(existing.result ?? "")) {
    return { httpStatus: 200, result: "duplicate" };
  }

  const payment = await deps.findPaymentByReference(event.pspReference);
  const eventId = existing
    ? existing.id
    : await deps.insertPendingEvent({ ...event, paymentId: payment?.id ?? null });

  if (!payment) {
    await deps.finalizeEvent(eventId, { paymentId: null, result: "quarantined", processedAt: null });
    return { httpStatus: 200, result: "quarantined" };
  }

  const settled = await settleStatus(deps, payment, event.reportedStatus, event.externalEventId);
  if (!settled) {
    await deps.finalizeEvent(eventId, { paymentId: payment.id, result: "retry_pending", processedAt: null });
    return { httpStatus: 409, result: "retry_pending" };
  }

  const result = settled.from === settled.to ? "ignored_stale" : "applied";
  await deps.finalizeEvent(eventId, {
    paymentId: payment.id,
    result,
    processedAt: new Date().toISOString(),
  });
  return { httpStatus: 200, result, status: settled.to };
}

async function settleStatus(
  deps: ProcessDependencies,
  payment: PaymentRow,
  reported: PaymentLedgerStatus,
  externalEventId: string,
): Promise<{ from: PaymentLedgerStatus; to: PaymentLedgerStatus } | null> {
  let current = payment;
  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
    const next = nextPaymentStatus(current.status, reported);
    if (next === current.status) return { from: current.status, to: current.status };

    if (await deps.applyStatusCas(payment.id, current.status, next)) {
      await deps.insertAuditEvent(payment.id, current.status, next, externalEventId);
      return { from: current.status, to: next };
    }

    const refreshed = await deps.findPaymentById(payment.id);
    if (!refreshed) return null;
    current = refreshed;
  }
  return null;
}
