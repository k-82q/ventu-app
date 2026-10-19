import { assertEquals } from "jsr:@std/assert@1";
import {
  createPaymentReconcileHandler,
  defaultPeriod,
  parsePeriod,
} from "../payment-reconcile/index.ts";
import type { CandidatePayment, ReconcileStore } from "../payment-reconcile/types.ts";

const PAYMENT_MATCH = { id: "p1", pspToken: "tok-1", status: "paid" as const, amountClp: 10_000 };
const PAYMENT_AMOUNT_MISMATCH = { id: "p2", pspToken: "tok-2", status: "paid" as const, amountClp: 10_000 };
const PAYMENT_STATUS_MISMATCH = { id: "p3", pspToken: "tok-3", status: "pending" as const, amountClp: 5_000 };
const PAYMENT_NOT_FOUND = { id: "p4", pspToken: "tok-4", status: "paid" as const, amountClp: 5_000 };

function store(payments: CandidatePayment[]) {
  const items: unknown[] = [];
  const reports: Record<string, unknown>[] = [];
  const alerts: unknown[] = [];
  const value: ReconcileStore & { items: unknown[]; reports: typeof reports; alerts: unknown[] } = {
    createReport: (periodStart, periodEnd) => {
      const id = `report-${reports.length + 1}`;
      reports.push({ id, periodStart, periodEnd, status: "running" });
      return Promise.resolve(id);
    },
    listCandidatePayments: () => Promise.resolve(payments),
    recordItem: (reportId, item) => {
      items.push({ reportId, ...item });
      return Promise.resolve();
    },
    finishReport: (reportId, counts) => {
      reports.push({ reportId, status: "completed", ...counts });
      return Promise.resolve();
    },
    failReport: (reportId, errorCode) => {
      reports.push({ reportId, status: "failed", errorCode });
      return Promise.resolve();
    },
    enqueueDivergenceAlert: (reportId, divergenceCount) => {
      alerts.push({ reportId, divergenceCount });
      return Promise.resolve();
    },
    items,
    reports,
    alerts,
  };
  return value;
}

function checkPspFor(amountByToken: Record<string, { status: string; amountClp: number } | null>) {
  return (token: string) => Promise.resolve(amountByToken[token] ?? null);
}

function request(body?: unknown, token = "worker-secret") {
  return new Request("http://localhost/payment-reconcile", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? "{}" : JSON.stringify(body),
  });
}

Deno.test("rejects calls without the worker token", async () => {
  const handler = createPaymentReconcileHandler({
    store: store([]),
    checkPsp: () => Promise.resolve(null),
    workerToken: "worker-secret",
  });
  const res = await handler(new Request("http://localhost/payment-reconcile", { method: "POST" }));
  assertEquals(res.status, 401);
});

Deno.test("a matching payment is counted but not recorded as an item", async () => {
  const database = store([PAYMENT_MATCH]);
  const handler = createPaymentReconcileHandler({
    store: database,
    checkPsp: checkPspFor({ "tok-1": { status: "AUTHORIZED", amountClp: 10_000 } }),
    workerToken: "worker-secret",
  });
  const res = await handler(request());

  assertEquals(res.status, 200);
  assertEquals(await res.json(), { ok: true, data: { reportId: "report-1", checked: 1, matched: 1, divergences: 0 } });
  assertEquals(database.items, []);
  assertEquals(database.alerts, []);
});

Deno.test("an amount mismatch is recorded and alerted even if status agrees", async () => {
  const database = store([PAYMENT_AMOUNT_MISMATCH]);
  const handler = createPaymentReconcileHandler({
    store: database,
    checkPsp: checkPspFor({ "tok-2": { status: "AUTHORIZED", amountClp: 9_000 } }),
    workerToken: "worker-secret",
  });
  const res = await handler(request());

  assertEquals((await res.json()).data.divergences, 1);
  assertEquals(database.items, [{
    reportId: "report-1",
    paymentId: "p2",
    divergenceKind: "amount_mismatch",
    localStatus: "paid",
    localAmountClp: 10_000,
    pspStatus: "AUTHORIZED",
    pspAmountClp: 9_000,
  }]);
  assertEquals(database.alerts, [{ reportId: "report-1", divergenceCount: 1 }]);
});

Deno.test("a status mismatch is recorded: local pending but Webpay already authorized", async () => {
  const database = store([PAYMENT_STATUS_MISMATCH]);
  const handler = createPaymentReconcileHandler({
    store: database,
    checkPsp: checkPspFor({ "tok-3": { status: "AUTHORIZED", amountClp: 5_000 } }),
    workerToken: "worker-secret",
  });
  await handler(request());

  assertEquals(database.items, [{
    reportId: "report-1",
    paymentId: "p3",
    divergenceKind: "status_mismatch",
    localStatus: "pending",
    localAmountClp: 5_000,
    pspStatus: "AUTHORIZED",
    pspAmountClp: 5_000,
  }]);
});

Deno.test("a payment Webpay never heard of is classified as psp_not_found", async () => {
  const database = store([PAYMENT_NOT_FOUND]);
  const handler = createPaymentReconcileHandler({
    store: database,
    checkPsp: () => Promise.resolve(null),
    workerToken: "worker-secret",
  });
  await handler(request());

  assertEquals(database.items[0], {
    reportId: "report-1",
    paymentId: "p4",
    divergenceKind: "psp_not_found",
    localStatus: "paid",
    localAmountClp: 5_000,
    pspStatus: null,
    pspAmountClp: null,
  });
});

Deno.test("no alert is enqueued when nothing diverges", async () => {
  const database = store([PAYMENT_MATCH]);
  const handler = createPaymentReconcileHandler({
    store: database,
    checkPsp: checkPspFor({ "tok-1": { status: "AUTHORIZED", amountClp: 10_000 } }),
    workerToken: "worker-secret",
  });
  await handler(request());

  assertEquals(database.alerts, []);
});

Deno.test("an explicit period is forwarded instead of the default", async () => {
  const database = store([]);
  const handler = createPaymentReconcileHandler({
    store: database,
    checkPsp: () => Promise.resolve(null),
    workerToken: "worker-secret",
  });
  await handler(request({ periodStart: "2026-01-01T00:00:00Z", periodEnd: "2026-01-02T00:00:00Z" }));

  assertEquals(database.reports[0], {
    id: "report-1",
    periodStart: "2026-01-01T00:00:00.000Z",
    periodEnd: "2026-01-02T00:00:00.000Z",
    status: "running",
  });
});

Deno.test("an inverted explicit period is rejected before touching the store", async () => {
  const database = store([]);
  const handler = createPaymentReconcileHandler({
    store: database,
    checkPsp: () => Promise.resolve(null),
    workerToken: "worker-secret",
  });
  const res = await handler(request({ periodStart: "2026-01-02T00:00:00Z", periodEnd: "2026-01-01T00:00:00Z" }));

  assertEquals(res.status, 400);
  assertEquals(database.reports, []);
});

Deno.test("defaultPeriod returns the previous full Chile day (approx. UTC-3)", () => {
  const period = defaultPeriod(new Date("2026-03-10T12:00:00Z"));
  assertEquals(period, { periodStart: "2026-03-09T03:00:00.000Z", periodEnd: "2026-03-10T03:00:00.000Z" });
});

Deno.test("parsePeriod falls back to defaultPeriod when the body carries neither bound", () => {
  const now = new Date("2026-03-10T12:00:00Z");
  assertEquals(parsePeriod({}, now), defaultPeriod(now));
  assertEquals(parsePeriod(null, now), defaultPeriod(now));
});

Deno.test("a technical failure marks the report failed instead of leaving it running forever", async () => {
  const database = store([PAYMENT_MATCH]);
  const handler = createPaymentReconcileHandler({
    store: database,
    checkPsp: () => Promise.reject(new Error("network down")),
    workerToken: "worker-secret",
  });
  const res = await handler(request());

  assertEquals(res.status, 500);
  assertEquals(database.reports.some((r) => r.status === "failed"), true);
});
