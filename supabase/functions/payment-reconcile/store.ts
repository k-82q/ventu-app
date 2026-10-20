import type { SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import type { CandidatePayment, ReconcileCounts, ReconcileStore, ReconciliationItem } from "./types.ts";

function toCandidate(row: Record<string, unknown>): CandidatePayment {
  const raw = (row.raw ?? {}) as Record<string, unknown>;
  return {
    id: row.id as string,
    webpayToken: raw.token as string,
    status: row.status as CandidatePayment["status"],
    grossAmountClp: Number(row.gross_amount),
  };
}

/** `client` debe ser un cliente service_role: ignora RLS a propósito (el
 * job lee pagos de todos los proveedores/clientes para conciliar el período). */
export function createSupabaseReconcileStore(client: SupabaseClient): ReconcileStore {
  return {
    async createReport(periodStart, periodEnd) {
      const { data, error } = await client
        .from("reconciliation_reports")
        .insert({ period_start: periodStart, period_end: periodEnd })
        .select("id")
        .single();
      if (error || !data) throw new Error(`CREATE_REPORT_FAILED:${error?.message ?? "no row"}`);
      return data.id as string;
    },

    async listCandidatePayments(periodStart, periodEnd) {
      const { data, error } = await client
        .from("payments")
        .select("id, status, gross_amount, raw")
        .not("raw->>token", "is", null)
        .gte("created_at", periodStart)
        .lt("created_at", periodEnd);
      if (error) throw new Error(`LIST_PAYMENTS_FAILED:${error.message}`);
      return (data ?? []).map(toCandidate);
    },

    async recordItem(reportId, item: ReconciliationItem) {
      const { error } = await client.from("reconciliation_items").insert({
        report_id: reportId,
        payment_id: item.paymentId,
        divergence_kind: item.divergenceKind,
        local_status: item.localStatus,
        local_amount_clp: item.localGrossAmountClp,
        psp_status: item.pspStatus,
        psp_amount_clp: item.pspAmountClp,
      });
      if (error) throw new Error(`RECORD_ITEM_FAILED:${error.message}`);
    },

    async finishReport(reportId, counts: ReconcileCounts) {
      const { error } = await client
        .from("reconciliation_reports")
        .update({
          status: "completed",
          checked_count: counts.checked,
          match_count: counts.matched,
          divergence_count: counts.divergences,
          finished_at: new Date().toISOString(),
        })
        .eq("id", reportId);
      if (error) throw new Error(`FINISH_REPORT_FAILED:${error.message}`);
    },

    async failReport(reportId, errorCode) {
      await client
        .from("reconciliation_reports")
        .update({ status: "failed", error_code: errorCode, finished_at: new Date().toISOString() })
        .eq("id", reportId);
    },

    async enqueueDivergenceAlert(reportId, divergenceCount) {
      const { data: admins, error } = await client.from("profiles").select("id").eq("is_admin", true);
      if (error) throw new Error(`LIST_ADMINS_FAILED:${error.message}`);
      if (!admins?.length) return;

      const rows = admins.map((admin: { id: string }) => ({
        type: "payment_reconciliation.divergence",
        recipient_id: admin.id,
        channel: "email",
        template_key: "payment_reconciliation.divergence",
        dedupe_key: `reconciliation:${reportId}:${admin.id}`,
        payload: { report_id: reportId, divergence_count: divergenceCount },
      }));
      const { error: insertError } = await client.from("outbox_events").insert(rows);
      if (insertError) throw new Error(`ENQUEUE_ALERT_FAILED:${insertError.message}`);
    },
  };
}
