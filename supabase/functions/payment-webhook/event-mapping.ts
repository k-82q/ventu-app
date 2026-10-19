// Traduce la notificación cruda del PSP a la forma que el reductor (OBS-60) y
// payment_events (OBS-51/59) necesitan. El payload crudo nunca se persiste
// (payment_events solo guarda su hash); por eso el hash se calcula aquí, sobre
// el cuerpo exacto que llegó, no sobre una reserialización.

import { sha256Hex } from "../confirmation-codes/crypto.ts";
import type { PaymentLedgerStatus } from "./reducer.ts";

export type MappedEvent = {
  externalEventId: string;
  pspReference: string;
  reportedStatus: PaymentLedgerStatus;
  payloadHash: string;
};

// Vocabulario genérico de notificación (ADR-002: sin asumir un PSP concreto).
// Ajustar aquí cuando se integre el PSP real.
const STATUS_MAP: Record<string, PaymentLedgerStatus> = {
  INITIALIZED: "pending",
  PENDING: "pending",
  AUTHORIZED: "authorized_or_held",
  HELD: "authorized_or_held",
  PAID: "paid",
  CAPTURED: "paid",
  PARTIALLY_NULLIFIED: "paid",
  FAILED: "failed",
  REJECTED: "failed",
  NULLIFIED: "refunded",
  REFUNDED: "refunded",
  REVERSED: "refunded",
  DISPUTED: "disputed",
  CHARGEBACK: "disputed",
};

export async function mapPspEvent(rawBody: string): Promise<MappedEvent> {
  const parsed: unknown = JSON.parse(rawBody);
  if (!parsed || typeof parsed !== "object") throw new Error("INVALID_INPUT");

  const body = parsed as Record<string, unknown>;
  const externalEventId = typeof body.id === "string" ? body.id : "";
  const pspReference = typeof body.pspReference === "string" ? body.pspReference : "";
  const rawStatus = typeof body.status === "string" ? body.status.toUpperCase() : "";
  const reportedStatus = STATUS_MAP[rawStatus];

  if (!externalEventId || !pspReference || !reportedStatus) throw new Error("INVALID_INPUT");

  return { externalEventId, pspReference, reportedStatus, payloadHash: await sha256Hex(rawBody) };
}
