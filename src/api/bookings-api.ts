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
} from "./types";
import { providerVisitStatus } from "@/features/maestro/visit-status";

type Row = Record<string, unknown>;

const DEFAULT_TIMEZONE = "America/Santiago";

function formatSlot(scheduledAt: string, timezone: string): string {
  return new Intl.DateTimeFormat("es-CL", {
    timeZone: timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(scheduledAt)).replace(".", "");
}

const toInitials = (name: string): string =>
  name.split(" ").slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

const BOOKING_SELECT = `
  id, client_id, provider_id, scheduled_at, status, payment_status,
  confirmation_status, confirmation_expires_at, amount_clp, notes,
  services(title),
  provider:profiles!bookings_provider_id_fkey(full_name, provider_profiles(trade, timezone)),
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
    clientId: r.client_id as string,
    providerId: r.provider_id as string,
    providerName,
    providerInitials: toInitials(providerName),
    trade: (pp?.trade as string) ?? (service?.title as string) ?? "",
    slotLabel: formatSlot(
      r.scheduled_at as string,
      (pp?.timezone as string) ?? DEFAULT_TIMEZONE,
    ),
    addressLine: (addr?.line as string) ?? "",
    amountClp: Number(r.amount_clp),
    status: r.status as BookingStatus,
    paymentStatus: r.payment_status as PaymentStatus,
    confirmationStatus: r.confirmation_status as ConfirmationStatus,
    confirmationExpiresAt: (r.confirmation_expires_at as string | null) ?? undefined,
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

export async function getMaestroVisits(): Promise<MaestroVisit[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { data, error } = await supabase
    .from("bookings")
    .select(`
      id, scheduled_at, status, confirmation_status, confirmation_expires_at,
      services(title),
      client:profiles!bookings_client_id_fkey(full_name, phone),
      provider:profiles!bookings_provider_id_fkey(provider_profiles(timezone)),
      addresses(line)
    `)
    .eq("provider_id", user.id)
    .in("status", ["accepted", "in_progress", "completion_requested"])
    .order("scheduled_at");
  if (error) throw new Error(`Visitas: ${error.message}`);

  return (data ?? []).map((r) => {
    const row = r as unknown as Row;
    const client = row.client as Row | null;
    const clientName = (client?.full_name as string) ?? "Cliente";
    const service = row.services as Row | null;
    const addr = row.addresses as Row | null;
    const status = row.status as BookingStatus;
    const provider = row.provider as Row | null;
    const providerProfiles = provider?.provider_profiles as Row[] | null;
    return {
      id: row.id as string,
      clientInitials: toInitials(clientName),
      clientName,
      clientPhone: (client?.phone as string) ?? "",
      address: (addr?.line as string) ?? "",
      scheduledAt: row.scheduled_at as string,
      slotLabel: formatSlot(
        row.scheduled_at as string,
        (providerProfiles?.[0]?.timezone as string) ?? DEFAULT_TIMEZONE,
      ),
      serviceName: (service?.title as string) ?? "",
      status: providerVisitStatus(
        status,
        row.confirmation_status as ConfirmationStatus,
        row.confirmation_expires_at as string | null | undefined,
      ),
      bookingStatus: status,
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
      id, status, scheduled_at, amount_clp, created_at,
      services(title),
      client:profiles!bookings_client_id_fkey(full_name),
      provider:profiles!bookings_provider_id_fkey(provider_profiles(timezone)),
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
    const provider = row.provider as Row | null;
    const providerProfiles = provider?.provider_profiles as Row[] | null;
    return {
      id: row.id as string,
      status: row.status as BookingStatus,
      clientInitials: toInitials(clientName),
      clientName,
      comuna: (addrComuna?.name as string) ?? "",
      serviceName: (service?.title as string) ?? "",
      slotLabel: formatSlot(
        row.scheduled_at as string,
        (providerProfiles?.[0]?.timezone as string) ?? DEFAULT_TIMEZONE,
      ),
      amountClp: Number(row.amount_clp),
      isNew: new Date(row.created_at as string).getTime() > oneDay,
    };
  });
}
