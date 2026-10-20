// Fakes en memoria del webhook de pagos (OBS-59/60), compartidos por las
// suites de dedupe/convergencia y de caos de orden (OBS-78). Reproducen la I/O
// de `ProcessDependencies` sin una base real: el CAS se resuelve contra un
// único `payment` mutable, igual que `UPDATE ... WHERE status = expected`.

import type { ProcessDependencies } from "../payment-webhook/process-event.ts";
import type { MappedEvent } from "../payment-webhook/event-mapping.ts";
import type { PaymentLedgerStatus } from "../payment-webhook/reducer.ts";

export type FakeStore = {
  deps: ProcessDependencies;
  payment: { id: string; status: PaymentLedgerStatus };
  audit: { from: PaymentLedgerStatus; to: PaymentLedgerStatus }[];
};

export function fakeStore(initialStatus: PaymentLedgerStatus): FakeStore {
  const payment = { id: "pay-1", status: initialStatus };
  const events = new Map<string, { id: string; paymentId: string | null; result: string | null; payloadHash: string }>();
  const audit: { from: PaymentLedgerStatus; to: PaymentLedgerStatus }[] = [];
  let seq = 0;

  const deps: ProcessDependencies = {
    findEventByExternalId: (id) => Promise.resolve(events.get(id) ?? null),
    findPaymentByReference: () => Promise.resolve({ ...payment }),
    findPaymentById: (id) => Promise.resolve(id === payment.id ? { ...payment } : null),
    insertPendingEvent: (event) => {
      const id = `evt-${++seq}`;
      events.set(event.externalEventId, { id, paymentId: event.paymentId, result: null, payloadHash: event.payloadHash });
      return Promise.resolve(id);
    },
    finalizeEvent: (id, params) => {
      for (const [key, row] of events) {
        if (row.id === id) events.set(key, { ...row, paymentId: params.paymentId, result: params.result });
      }
      return Promise.resolve();
    },
    applyStatusCas: (id, expected, next) => {
      if (payment.id !== id || payment.status !== expected) return Promise.resolve(false);
      payment.status = next;
      return Promise.resolve(true);
    },
    insertAuditEvent: (_id, from, to) => {
      audit.push({ from, to });
      return Promise.resolve();
    },
  };
  return { deps, payment, audit };
}

export function event(id: string, reportedStatus: PaymentLedgerStatus): MappedEvent {
  return { externalEventId: id, pspReference: "ref-1", reportedStatus, payloadHash: `hash-${id}` };
}
