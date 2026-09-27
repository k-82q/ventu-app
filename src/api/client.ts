/**
 * Cliente API. Todas las lecturas ahora vienen de Supabase.
 * Las mutaciones financieras (crear reserva, confirmar, aceptar/rechazar)
 * se resolverán por Edge Functions (OBS-32); por ahora lanzan error.
 */

import type { Booking, Earnings } from "./types";

// ── Catálogo (Supabase) ─────────────────────────────────────────
export {
  getCategories,
  getCategoryBySlug,
  getServicesByCategory,
  getFeaturedServices,
} from "./catalog";
export {
  getProvider,
  getProviderProfile,
  getProvidersByCategory,
} from "./catalog-providers";
export type { FeaturedService } from "./types";

// ── Cuenta (Supabase) ───────────────────────────────────────────
export { getUserProfile, getPaymentMethods, getAddresses } from "./account";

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

// ── Ingresos del maestro (pendiente OBS-32) ─────────────────────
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

// ── Mutaciones (pendiente Edge Functions OBS-32) ────────────────

export interface CreateBookingInput {
  providerId: string;
  slotLabel: string;
  addressLine: string;
  phone: string;
  idempotencyKey: string;
}

export async function createBooking(_input: CreateBookingInput): Promise<Booking> {
  throw new Error("El sistema de reservas aún no está disponible. Próximamente.");
}

export interface ConfirmCompletionInput {
  bookingId: string;
  idempotencyKey: string;
}

export async function confirmCompletion(_input: ConfirmCompletionInput): Promise<Booking> {
  throw new Error("La confirmación de servicio aún no está disponible. Próximamente.");
}

export async function respondJobRequest(_input: {
  requestId: string;
  action: "accept" | "reject";
}): Promise<void> {
  throw new Error("La gestión de solicitudes aún no está disponible. Próximamente.");
}
