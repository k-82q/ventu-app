/**
 * Netos del maestro. `payments.provider_net` (OBS-50) es lo que
 * efectivamente le corresponde — ya restados platform_fee y
 * processor_fee — nunca `gross_amount` ("lo que cobra el maestro").
 * Sin integración de retiro todavía: solo lectura, ningún ajuste de saldo.
 */

import { supabase } from "@/lib/supabase";
import type { Earnings, Movement } from "./types";

type Row = Record<string, unknown>;

// `payments.status` real (enum `payment_ledger_status`, OBS-50) —
// deliberadamente distinto de `bookings.payment_status`: no mezclar los dos.
type PaymentLedgerStatus =
  | "not_started" | "pending" | "authorized_or_held" | "paid"
  | "release_pending" | "released" | "failed" | "refunded" | "disputed";
const CAPTURED_STATUSES: PaymentLedgerStatus[] = ["paid", "release_pending", "released", "refunded", "disputed"];
const HELD_STATUSES: PaymentLedgerStatus[] = ["paid", "release_pending"];

const PAYMENTS_SELECT = `
  id, scheduled_at,
  services(title),
  client:profiles!bookings_client_id_fkey(full_name),
  payments(status, provider_net, created_at)
`;

function dateLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOf(today) - startOf(date)) / 86_400_000);
  if (diffDays === 0) return "Hoy";
  if (diffDays === 1) return "Ayer";
  return date.toLocaleDateString("es-CL", { day: "numeric", month: "short" }).replace(".", "");
}

function toMovement(row: Row, payment: Row): Movement {
  const service = row.services as Row | null;
  const client = row.client as Row | null;
  return {
    id: `${row.id}`,
    clientName: (client?.full_name as string) ?? "Cliente",
    serviceName: (service?.title as string) ?? "",
    dateLabel: dateLabel(payment.created_at as string),
    amountClp: Number(payment.provider_net),
    released: payment.status === "released",
  };
}

export async function getEarnings(): Promise<Earnings> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { data, error } = await supabase
    .from("bookings")
    .select(PAYMENTS_SELECT)
    .eq("provider_id", user.id);
  if (error) throw new Error(`Ingresos: ${error.message}`);

  const now = new Date();
  const captured = (data ?? [])
    .map((r) => {
      const row = r as unknown as Row;
      return { row, payment: (row.payments as Row[] | null)?.[0] };
    })
    .filter(({ payment }) => payment && CAPTURED_STATUSES.includes(payment.status as PaymentLedgerStatus))
    .sort((a, b) => (b.payment!.created_at as string).localeCompare(a.payment!.created_at as string));

  let monthTotalClp = 0;
  let previousMonthTotalClp = 0;
  let heldClp = 0;
  let heldCount = 0;
  for (const { payment } of captured) {
    const amount = Number(payment!.provider_net);
    const capturedAt = new Date(payment!.created_at as string);
    if (capturedAt.getFullYear() === now.getFullYear() && capturedAt.getMonth() === now.getMonth()) {
      monthTotalClp += amount;
    } else if (capturedAt.getFullYear() === now.getFullYear() && capturedAt.getMonth() === now.getMonth() - 1) {
      previousMonthTotalClp += amount;
    }
    if (HELD_STATUSES.includes(payment!.status as PaymentLedgerStatus)) {
      heldClp += amount;
      heldCount++;
    }
  }
  const movements = captured.map(({ row, payment }) => toMovement(row, payment!));

  return {
    monthLabel: now.toLocaleDateString("es-CL", { month: "long", year: "numeric" }),
    monthTotalClp,
    monthDelta: previousMonthTotalClp > 0
      ? `$${previousMonthTotalClp.toLocaleString("es-CL")} el mes anterior`
      : "Sin datos del mes anterior",
    heldClp,
    heldNote: heldCount > 0 ? heldCount === 1 ? "1 visita por liberar" : `${heldCount} visitas por liberar` : "Sin retenciones activas",
    payoutNote: "Las transferencias se coordinan manualmente mientras no exista retiro automático.",
    movements,
  };
}
