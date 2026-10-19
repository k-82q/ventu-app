// Acceso a datos del webhook de pago. Primitivas finas sobre Supabase; la
// lógica de negocio (dedupe, convergencia) vive en process-event.ts.

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import type { PaymentLedgerStatus } from "./reducer.ts";

export type PaymentRow = { id: string; status: PaymentLedgerStatus };
export type EventRow = { id: string; paymentId: string | null; result: string | null; payloadHash: string };
export type PendingEvent = {
  externalEventId: string;
  payloadHash: string;
  paymentId: string | null;
  pspReference: string;
  reportedStatus: PaymentLedgerStatus;
};
export type FinalizeParams = { paymentId: string | null; result: string; processedAt: string | null };

export function adminClient(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
}

export async function findPaymentByReference(
  client: SupabaseClient,
  pspReference: string,
): Promise<PaymentRow | null> {
  const { data, error } = await client
    .from("payments")
    .select("id, status")
    .eq("psp_reference", pspReference)
    .maybeSingle();
  if (error) throw error;
  return data as PaymentRow | null;
}

export async function findPaymentById(client: SupabaseClient, paymentId: string): Promise<PaymentRow | null> {
  const { data, error } = await client
    .from("payments")
    .select("id, status")
    .eq("id", paymentId)
    .maybeSingle();
  if (error) throw error;
  return data as PaymentRow | null;
}

export async function findEventByExternalId(
  client: SupabaseClient,
  externalEventId: string,
): Promise<EventRow | null> {
  const { data, error } = await client
    .from("payment_events")
    .select("id, payment_id, result, payload_hash")
    .eq("external_event_id", externalEventId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { id: data.id, paymentId: data.payment_id, result: data.result, payloadHash: data.payload_hash };
}

export async function insertPendingEvent(client: SupabaseClient, event: PendingEvent): Promise<string> {
  const { data, error } = await client
    .from("payment_events")
    .insert({
      external_event_id: event.externalEventId,
      payload_hash: event.payloadHash,
      payment_id: event.paymentId,
      psp_reference: event.pspReference,
      reported_status: event.reportedStatus,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function finalizeEvent(
  client: SupabaseClient,
  eventId: string,
  params: FinalizeParams,
): Promise<void> {
  const { error } = await client
    .from("payment_events")
    .update({ payment_id: params.paymentId, result: params.result, processed_at: params.processedAt })
    .eq("id", eventId);
  if (error) throw error;
}

export async function applyStatusCas(
  client: SupabaseClient,
  paymentId: string,
  expected: PaymentLedgerStatus,
  next: PaymentLedgerStatus,
): Promise<boolean> {
  const { data, error } = await client
    .from("payments")
    .update({ status: next })
    .eq("id", paymentId)
    .eq("status", expected)
    .select("id");
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

export async function insertAuditEvent(
  client: SupabaseClient,
  paymentId: string,
  from: PaymentLedgerStatus,
  to: PaymentLedgerStatus,
  externalEventId: string,
): Promise<void> {
  const { error } = await client
    .from("payment_audit_events")
    .insert({
      payment_id: paymentId,
      from_status: from,
      to_status: to,
      external_event_id: externalEventId,
    });
  if (error) throw error;
}
