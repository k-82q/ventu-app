// OBS-76: conciliar pagos con el PSP. Compara los pagos locales de un
// período contra Webpay y deja un reporte consultable. Nunca ajusta saldos
// ni libera custodia — solo detecta y alerta (R-04 queda intacto).

import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { webpayClient } from "../_shared/webpay-client.ts";
import { classifyDivergence } from "./compare.ts";
import { createSupabaseReconcileStore } from "./store.ts";
import type { PspStatusResult, ReconcileStore } from "./types.ts";

type Period = { periodStart: string; periodEnd: string };
type Dependencies = {
  store: ReconcileStore;
  checkPsp: (token: string) => Promise<PspStatusResult>;
  workerToken: string;
  now?: () => Date;
};

function response(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** Día calendario completo anterior en hora de Chile, aproximada a UTC-3
 * fijo. Suficiente para un reporte diario; no es un corte contable exacto. */
export function defaultPeriod(now: Date): Period {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 3, 0, 0));
  const start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
  return { periodStart: start.toISOString(), periodEnd: end.toISOString() };
}

export function parsePeriod(body: unknown, now: Date): Period {
  if (!body || typeof body !== "object") return defaultPeriod(now);
  const input = body as Record<string, unknown>;
  if (input.periodStart === undefined && input.periodEnd === undefined) return defaultPeriod(now);
  if (typeof input.periodStart !== "string" || typeof input.periodEnd !== "string") {
    throw new Error("INVALID_PERIOD");
  }
  const start = new Date(input.periodStart);
  const end = new Date(input.periodEnd);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    throw new Error("INVALID_PERIOD");
  }
  return { periodStart: start.toISOString(), periodEnd: end.toISOString() };
}

async function runReconciliation(store: ReconcileStore, checkPsp: Dependencies["checkPsp"], period: Period) {
  const reportId = await store.createReport(period.periodStart, period.periodEnd);
  try {
    const payments = await store.listCandidatePayments(period.periodStart, period.periodEnd);
    let matched = 0;
    let divergences = 0;
    for (const payment of payments) {
      const psp = await checkPsp(payment.webpayToken);
      const kind = classifyDivergence(payment, psp);
      if (!kind) {
        matched++;
        continue;
      }
      divergences++;
      await store.recordItem(reportId, {
        paymentId: payment.id,
        divergenceKind: kind,
        localStatus: payment.status,
        localGrossAmountClp: payment.grossAmountClp,
        pspStatus: psp?.status ?? null,
        pspAmountClp: psp?.amountClp ?? null,
      });
    }
    await store.finishReport(reportId, { checked: payments.length, matched, divergences });
    if (divergences > 0) await store.enqueueDivergenceAlert(reportId, divergences);
    return { reportId, checked: payments.length, matched, divergences };
  } catch (error) {
    await store.failReport(reportId, "RECONCILE_FAILED").catch(() => {});
    throw error;
  }
}

export function createPaymentReconcileHandler(deps: Dependencies) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") return response({ ok: false, error: "INVALID_METHOD" }, 405);
    if (!deps.workerToken) return response({ ok: false, error: "WORKER_NOT_CONFIGURED" }, 503);
    if (request.headers.get("Authorization") !== `Bearer ${deps.workerToken}`) {
      return response({ ok: false, error: "UNAUTHENTICATED" }, 401);
    }

    let period: Period;
    try {
      const body = await request.json().catch(() => null);
      period = parsePeriod(body, (deps.now ?? (() => new Date()))());
    } catch {
      return response({ ok: false, error: "INVALID_PERIOD" }, 400);
    }

    try {
      const result = await runReconciliation(deps.store, deps.checkPsp, period);
      return response({ ok: true, data: result }, 200);
    } catch {
      return response({ ok: false, error: "RECONCILE_FAILED" }, 500);
    }
  };
}

async function checkPsp(token: string): Promise<PspStatusResult> {
  try {
    const result = await webpayClient.status(token);
    const status = result.status;
    const amount = result.amount;
    if (typeof status !== "string" || typeof amount !== "number") return null;
    return { status, amountClp: amount };
  } catch {
    return null;
  }
}

if (import.meta.main) {
  const client = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );
  Deno.serve(createPaymentReconcileHandler({
    store: createSupabaseReconcileStore(client),
    checkPsp,
    workerToken: Deno.env.get("RECONCILE_WORKER_TOKEN") ?? "",
  }));
}
