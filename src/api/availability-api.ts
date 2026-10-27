import { supabase } from "@/lib/supabase";
import type { Provider, ResolvedTimeSlot } from "./types";
import { availabilityRanges } from "./availability-window";

type SlotRow = {
  starts_at: string;
  ends_at: string;
  provider_timezone: string;
  local_date: string;
  local_weekday: number;
  local_start: string;
  local_end: string;
  duration_minutes: number;
  status: "available" | "blocked";
  reason: "available" | "booked";
};

const DAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;

function mapSlot(row: SlotRow, serviceId: string): ResolvedTimeSlot {
  const start = row.local_start.slice(0, 5);
  const end = row.local_end.slice(0, 5);
  return {
    id: row.starts_at,
    label: `${DAYS[row.local_weekday]} ${start} - ${end}`,
    serviceId,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    timezone: row.provider_timezone,
    localDate: row.local_date,
    available: row.status === "available",
  };
}

async function fetchSlots(
  providerId: string,
  serviceId: string,
  range: { from: string; to: string },
): Promise<ResolvedTimeSlot[]> {
  const { data, error } = await supabase.rpc("get_provider_slots", {
    p_provider_id: providerId,
    p_service_id: serviceId,
    p_from: range.from,
    p_to: range.to,
  });
  if (error) throw new Error(`Disponibilidad: ${error.message}`);
  return (data ?? []).map((row: unknown) => mapSlot(row as SlotRow, serviceId));
}

async function fetchSlotsAcross(providerId: string, serviceId: string, days: number) {
  const slots: ResolvedTimeSlot[] = [];
  for (const range of availabilityRanges(days)) {
    slots.push(...await fetchSlots(providerId, serviceId, range));
  }
  return slots;
}

export async function getSlots(providerId: string): Promise<ResolvedTimeSlot[]> {
  const { data: service, error } = await supabase
    .from("services")
    .select("id")
    .eq("provider_id", providerId)
    .eq("is_active", true)
    .order("price_clp")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Servicio: ${error.message}`);
  if (!service) return [];
  return (await fetchSlotsAcross(providerId, service.id, 14)).filter((slot) => slot.available);
}

export async function getNextSlot(
  providerId: string,
  serviceId: string,
): Promise<Provider["nextSlot"]> {
  let slots: ResolvedTimeSlot[];
  try {
    // Preview only: keep provider search responsive; booking retains 14 days.
    slots = await fetchSlotsAcross(providerId, serviceId, 7);
  } catch {
    return { label: "Sin disponibilidad", today: false };
  }
  const slot = slots.find((item) => item.available);
  if (!slot) return { label: "Sin disponibilidad", today: false };

  const localDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: slot.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const label = slot.label.replace(/ - .+$/, "");
  const today = slot.localDate === localDate;
  return { label: today ? `Hoy ${label.slice(4)}` : label, today };
}
