/**
 * Cliente API. Lecturas desde Supabase, mutaciones via Edge Functions.
 */

import { supabase } from "@/lib/supabase";
import { invokeCommand } from "@/lib/commands";
import type { Booking, BookingStatus, Earnings } from "./types";

// ── Catálogo (Supabase) ─────────────────────────────────────────
export {
  getCategories,
  getCategoryBySlug,
  getServicesByCategory,
  getFeaturedServices,
  getComunas,
} from "./catalog";
export {
  getProvider,
  getProviderProfile,
  getProvidersByCategory,
  searchProviders,
} from "./catalog-providers";
export type { FeaturedService } from "./types";

// ── Cuenta (Supabase) ───────────────────────────────────────────
export {
  getUserProfile,
  getPaymentMethods,
  getAddresses,
  createAddress,
  updateDefaultComuna,
} from "./account";
export type { CreateAddressInput } from "./account";

// ── Autogestión del maestro (Supabase) ───────────────────────────
export { getMyServices, createService, setServiceActive, deleteService } from "./maestro-services";
export type { CreateServiceInput } from "./maestro-services";
export { getMyAvailability, createAvailabilitySlot, deleteAvailabilitySlot } from "./maestro-availability";
export { getBankAccount, saveBankAccount } from "./maestro-bank";

// ── Reservas (Supabase lecturas) ────────────────────────────────
export {
  getBookings,
  getBooking,
  getMaestroVisits,
  getJobRequests,
  getSlots,
} from "./bookings-api";

// ── Notificaciones (Supabase) ───────────────────────────────────
export { getNotifications, getNotificationPrefs } from "./notifications-api";

// ── Ingresos del maestro (pendiente integración PSP) ────────────
export async function getEarnings(): Promise<Earnings> {
  return {
    monthLabel: new Date().toLocaleDateString("es-CL", { month: "long", year: "numeric" }),
    monthTotalClp: 0,
    monthDelta: "—",
    heldClp: 0,
    heldNote: "Sin retenciones activas",
    payoutNote: "Pendiente activación de pagos",
    movements: [],
  };
}

// ── Mutaciones (Edge Functions) ─────────────────────────────────

export interface CreateBookingInput {
  providerId: string;
  slotId: string;
  addressId?: string;
  phone: string;
}

export async function createBooking(input: CreateBookingInput): Promise<Booking> {
  const { data: svc } = await supabase
    .from("services")
    .select("id")
    .eq("provider_id", input.providerId)
    .eq("is_active", true)
    .order("price_clp")
    .limit(1)
    .single();
  if (!svc) throw new Error("Este maestro no tiene servicios activos.");

  const { data: slot } = await supabase
    .from("availability")
    .select("weekday, start_time")
    .eq("id", input.slotId)
    .single();
  if (!slot) throw new Error("La franja seleccionada ya no está disponible.");

  const now = new Date();
  const today = now.getDay();
  let daysAhead = ((slot.weekday as number) - today + 7) % 7;
  const [hh, mm] = (slot.start_time as string).split(":").map(Number);
  if (daysAhead === 0 && (now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= mm))) {
    daysAhead = 7;
  }
  const scheduled = new Date(now);
  scheduled.setDate(scheduled.getDate() + daysAhead);
  scheduled.setHours(hh, mm, 0, 0);

  const result = await invokeCommand("booking-create", {
    serviceId: svc.id,
    scheduledAt: scheduled.toISOString(),
    addressId: input.addressId,
    notes: input.phone ? `Contacto: ${input.phone}` : "",
  });
  return result as unknown as Booking;
}

export interface ConfirmCompletionInput {
  bookingId: string;
  expectedStatus: BookingStatus;
}

export async function confirmCompletion(input: ConfirmCompletionInput): Promise<Booking> {
  const result = await invokeCommand("booking-transition", {
    bookingId: input.bookingId,
    expectedStatus: input.expectedStatus,
    to: "completed",
  });
  return result as unknown as Booking;
}

export async function respondJobRequest(input: {
  requestId: string;
  expectedStatus: BookingStatus;
  action: "accept" | "reject";
}): Promise<void> {
  await invokeCommand("booking-transition", {
    bookingId: input.requestId,
    expectedStatus: input.expectedStatus,
    to: input.action === "accept" ? "accepted" : "rejected",
  });
}

export interface AdvanceVisitInput {
  bookingId: string;
  expectedStatus: BookingStatus;
}

/** El maestro inicia ruta hacia la visita: `accepted` → `in_progress`. */
export async function startVisit(input: AdvanceVisitInput): Promise<void> {
  await invokeCommand("booking-transition", {
    bookingId: input.bookingId,
    expectedStatus: input.expectedStatus,
    to: "in_progress",
  });
}

/**
 * El maestro marca el trabajo como terminado: `in_progress` →
 * `completion_requested`. Libera el pago solo cuando el cliente firme
 * la conformidad (R-04), no aquí.
 */
export async function requestVisitCompletion(input: AdvanceVisitInput): Promise<void> {
  await invokeCommand("booking-transition", {
    bookingId: input.bookingId,
    expectedStatus: input.expectedStatus,
    to: "completion_requested",
  });
}
