/**
 * Reservas — lecturas desde Supabase.
 * RLS: bookings_select_parts (client o provider de la reserva).
 */

import { supabase } from "@/lib/supabase";
import type {
  Booking,
  BookingStatus,
  ConfirmationStatus,
  JobRequest,
  MaestroVisit,
  PaymentStatus,
  TimeSlot,
} from "./types";

type Row = Record<string, unknown>;

const DAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;

function formatSlot(scheduledAt: string): string {
  const d = new Date(scheduledAt);
  const day = DAYS[d.getDay()];
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${day} ${hh}:${mm}`;
}

const toInitials = (name: string): string =>
  name.split(" ").slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

const BOOKING_SELECT = `
  id, provider_id, scheduled_at, status, payment_status,
  confirmation_status, amount_clp, notes,
  services(title),
  provider:profiles!bookings_provider_id_fkey(full_name, provider_profiles(trade)),
  addresses(line)
`;

function mapBooking(r: Row): Booking {
  const provider = r.provider as Row | null;
  const ppArr = provider?.provider_profiles as Row[] | null;
  const pp = ppArr?.[0] ?? null;
  const service = r.services as Row | null;
  const addr = r.addresses as Row | null;
  const providerName = (provider?.full_name as string) ?? "Proveedor";
  return {
    id: r.id as string,
    providerId: r.provider_id as string,
    providerName,
    providerInitials: toInitials(providerName),
    trade: (pp?.trade as string) ?? (service?.title as string) ?? "",
    slotLabel: formatSlot(r.scheduled_at as string),
    addressLine: (addr?.line as string) ?? "",
    amountClp: Number(r.amount_clp),
    status: r.status as BookingStatus,
    paymentStatus: r.payment_status as PaymentStatus,
    confirmationStatus: r.confirmation_status as ConfirmationStatus,
  };
}

export async function getBookings(): Promise<Booking[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_SELECT)
    .eq("client_id", user.id)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Reservas: ${error.message}`);
  return (data ?? []).map((r) => mapBooking(r as unknown as Row));
}

export async function getBooking(id: string): Promise<Booking | undefined> {
  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Reserva: ${error.message}`);
  if (!data) return undefined;
  return mapBooking(data as unknown as Row);
}

/** El embudo de reserva deja el teléfono en notes como "Contacto: …". */
function contactFromNotes(notes: unknown): string | undefined {
  if (typeof notes !== "string") return undefined;
  return notes.match(/Contacto:\s*(\+?[\d\s]+)/)?.[1]?.trim() || undefined;
}

export async function getMaestroVisits(): Promise<MaestroVisit[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { data, error } = await supabase
    .from("bookings")
    .select(`
      id, scheduled_at, status, notes,
      services(title),
      client:profiles!bookings_client_id_fkey(full_name, phone),
      addresses(line)
    `)
    .eq("provider_id", user.id)
    .in("status", ["accepted", "in_progress"])
    .order("scheduled_at");
  if (error) throw new Error(`Visitas: ${error.message}`);

  return (data ?? []).map((r) => {
    const row = r as unknown as Row;
    const client = row.client as Row | null;
    const clientName = (client?.full_name as string) ?? "Cliente";
    const service = row.services as Row | null;
    const addr = row.addresses as Row | null;
    return {
      id: row.id as string,
      clientInitials: toInitials(clientName),
      clientName,
      address: (addr?.line as string) ?? "",
      slotLabel: formatSlot(row.scheduled_at as string),
      serviceName: (service?.title as string) ?? "",
      status: row.status === "in_progress" ? "en_route" as const : "confirmed" as const,
      clientPhone: (client?.phone as string | null) || contactFromNotes(row.notes),
    };
  });
}

export async function getJobRequests(): Promise<JobRequest[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const oneDay = Date.now() - 24 * 60 * 60 * 1000;
  const { data, error } = await supabase
    .from("bookings")
    .select(`
      id, scheduled_at, amount_clp, created_at,
      services(title),
      client:profiles!bookings_client_id_fkey(full_name),
      addresses(line, comunas(name))
    `)
    .eq("provider_id", user.id)
    .eq("status", "requested")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Solicitudes: ${error.message}`);

  return (data ?? []).map((r) => {
    const row = r as unknown as Row;
    const client = row.client as Row | null;
    const clientName = (client?.full_name as string) ?? "Cliente";
    const service = row.services as Row | null;
    const addr = row.addresses as Row | null;
    const addrComuna = addr?.comunas as Row | null;
    return {
      id: row.id as string,
      clientInitials: toInitials(clientName),
      clientName,
      comuna: (addrComuna?.name as string) ?? "",
      serviceName: (service?.title as string) ?? "",
      slotLabel: formatSlot(row.scheduled_at as string),
      amountClp: Number(row.amount_clp),
      isNew: new Date(row.created_at as string).getTime() > oneDay,
    };
  });
}

export async function getSlots(providerId: string): Promise<TimeSlot[]> {
  const { data, error } = await supabase
    .from("availability")
    .select("id, weekday, start_time, end_time")
    .eq("provider_id", providerId)
    .order("weekday")
    .order("start_time");
  if (error) throw new Error(`Disponibilidad: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id,
    label: `${DAYS[r.weekday]} ${(r.start_time as string).slice(0, 5)} - ${(r.end_time as string).slice(0, 5)}`,
  }));
}
