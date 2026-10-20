// OBS-78 — Caos de pagos: eventos fuera de orden.
//
// Un webhook del PSP puede entregar sus eventos en cualquier orden (reenvíos,
// reintentos, latencia de red). El reducer (reducer.ts) es monótono: el estado
// del pago debe CONVERGER al mismo valor correcto sin importar el orden de
// llegada, y un evento tardío de menor rango nunca debe degradarlo.
//
// En vez de unos pocos órdenes elegidos a mano (payment-webhook.test.ts), este
// generador recorre TODAS las permutaciones de un set fijo y asserta la
// convergencia y la no-degradación en cada una.

import { assertEquals } from "jsr:@std/assert@1";
import { processWebhookEvent } from "../payment-webhook/process-event.ts";
import type { PaymentLedgerStatus } from "../payment-webhook/reducer.ts";
import { event, fakeStore } from "./payment-webhook-fakes.ts";

const LIFECYCLE_RANK: Record<string, number> = {
  not_started: 0, pending: 1, authorized_or_held: 2, paid: 3, release_pending: 4, released: 5,
};

type Reported = { id: string; status: PaymentLedgerStatus };

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [[...items]];
  return items.flatMap((item, index) => {
    const rest = [...items.slice(0, index), ...items.slice(index + 1)];
    return permutations(rest).map((tail) => [item, ...tail]);
  });
}

async function runSequence(sequence: readonly Reported[]) {
  const store = fakeStore("not_started");
  for (const { id, status } of sequence) {
    await processWebhookEvent(store.deps, event(id, status));
  }
  return { finalStatus: store.payment.status, audit: store.audit };
}

const LIFECYCLE: Reported[] = [
  { id: "pending", status: "pending" },
  { id: "authorized", status: "authorized_or_held" },
  { id: "paid", status: "paid" },
];

Deno.test("every arrival order of a lifecycle converges to the same correct status", async () => {
  const orders = permutations(LIFECYCLE);
  assertEquals(orders.length, 6); // 3! — toda permutación de llegada

  const finals = new Set<PaymentLedgerStatus>();
  for (const order of orders) {
    const { finalStatus, audit } = await runSequence(order);
    finals.add(finalStatus);
    // Ninguna transición degrada: cada salto del audit sube de rango.
    for (const step of audit) {
      assertEquals(LIFECYCLE_RANK[step.to] > LIFECYCLE_RANK[step.from], true, `degradó ${step.from}→${step.to}`);
    }
  }
  // Convergencia: un único estado final para las 6 permutaciones.
  assertEquals([...finals], ["paid"]);
});

Deno.test("a late lower-rank event arriving after settlement does not degrade the status", async () => {
  for (const late of ["pending", "authorized_or_held"] as PaymentLedgerStatus[]) {
    const { finalStatus } = await runSequence([...LIFECYCLE, { id: `late-${late}`, status: late }]);
    assertEquals(finalStatus, "paid");
  }
});

Deno.test("a terminal refund wins over every ordering of lifecycle events", async () => {
  const reports: Reported[] = [...LIFECYCLE.slice(1), { id: "refunded", status: "refunded" }];
  const finals = new Set<PaymentLedgerStatus>();
  for (const order of permutations(reports)) {
    finals.add((await runSequence(order)).finalStatus);
  }
  assertEquals([...finals], ["refunded"]);
});
