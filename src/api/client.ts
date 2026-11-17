/**
 * Cliente API. Lecturas desde Supabase, mutaciones via Edge Functions.
 */

import { CommandError, invokeCommand } from "@/lib/commands";
import { supabase } from "@/lib/supabase";
import type { Booking, BookingStatus } from "./types";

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

// ── Cancelación (Edge Function) ─────────────────────────────────
export { cancelBooking } from "./booking-cancel";
export type { BookingCancellation, CancelBookingInput } from "./booking-cancel";

// ── Cuenta (Supabase) ───────────────────────────────────────────
export {
  getUserProfile,
  getPaymentMethods,
  getAddresses,
  createAddress,
  setDefaultAddress,
  deleteAddress,
  updateDefaultComuna,
  updatePersonalData,
} from "./account";
export type { CreateAddressInput } from "./account";

// ── Autogestión del maestro (Supabase) ───────────────────────────
export { getMyServices, createService, setServiceActive, deleteService } from "./maestro-services";
export type { CreateServiceInput } from "./maestro-services";
export { getMyAvailability, createAvailabilitySlot, deleteAvailabilitySlot } from "./maestro-availability";
export { getBankAccount, saveBankAccount } from "./maestro-bank";
export { getProviderOnboarding } from "./maestro-onboarding";
export type { ProviderOnboarding } from "./types";
export { getEarnings } from "./maestro-earnings";

// ── Reservas (Supabase lecturas) ────────────────────────────────
export {
  getBookings,
  getBooking,
  getMaestroVisits,
  getJobRequests,
} from "./bookings-api";
export { getNextSlotState, getSlots } from "./availability-api";
export { getBookingPermissions } from "./booking-permissions";
export type { BookingPermission } from "./types";

// ── Reseñas (Supabase, insert directo vía RLS) ──────────────────
export { getBookingReview, createReview } from "./reviews";
export type { BookingReview, CreateReviewInput } from "./reviews";

// ── Checkout de pago (Edge Functions) ────────────────────────────
export { startCheckout, commitCheckout } from "./payment";
export type { StartCheckoutResult, CommitCheckoutResult, PspOrder } from "./payment";

// ── Documentos legales (Supabase) ────────────────────────────────
export { getPublishedLegalDocuments } from "./legal";
export type { LegalDocument } from "./legal";

// ── Notificaciones (Supabase) ───────────────────────────────────
export { getNotifications, getNotificationPrefs, markNotificationRead, setNotificationPref } from "./notifications-api";
export { createSupportCase, getSupportCase, listSupportCases, getSupportEvidenceUrl } from "./support";
export type { CaseCategory, SupportCase, SupportCaseSummary } from "./support";

// ── Mutaciones (Edge Functions) ─────────────────────────────────

export interface CreateBookingInput {
  serviceId: string;
  scheduledAt: string;
  addressId?: string;
  phone: string;
}

export async function createBooking(input: CreateBookingInput): Promise<Booking> {
  const result = await invokeCommand("booking-create", {
    serviceId: input.serviceId,
    scheduledAt: input.scheduledAt,
    addressId: input.addressId,
    notes: input.phone ? `Contacto: ${input.phone}` : "",
  });
  return result as unknown as Booking;
}

export interface ConfirmCompletionInput {
  bookingId: string;
  code: string;
}

export interface SignCompletionInput {
  bookingId: string;
  expectedStatus: BookingStatus;
}

export interface ConfirmCompletionResult {
  status: "confirmed";
}

export interface ConfirmationCodeResult {
  code: string;
  expiresAt: string;
}

export async function getConfirmationCode(bookingId: string): Promise<ConfirmationCodeResult> {
  const { data, error } = await supabase.functions.invoke<{ code?: unknown; expiresAt?: unknown; error?: string }>(
    "get-confirmation-code",
    { body: { bookingId } },
  );
  if (error) {
    const status = (error.context as Response | undefined)?.status;
    const code = status === 403
      ? "forbidden"
      : status === 409
        ? "not_available"
        : status === 401
          ? "unauthenticated"
          : "lookup_failed";
    throw new CommandError("El código no está disponible.", code);
  }
  if (typeof data?.code !== "string" || !/^\d{6}$/.test(data.code) || typeof data.expiresAt !== "string") {
    throw new CommandError("El código no está disponible.", "not_available");
  }
  return { code: data.code, expiresAt: data.expiresAt };
}

export async function confirmCompletion(input: ConfirmCompletionInput): Promise<ConfirmCompletionResult> {
  return invokeCommand("confirm-completion", {
    bookingId: input.bookingId,
    code: input.code,
  });
}

export async function signCompletion(input: SignCompletionInput): Promise<Booking> {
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

/** El proveedor solicita un OTP; el backend cambia el estado sólo al validar el código. */
export async function requestVisitCompletion(input: { bookingId: string }): Promise<void> {
  await invokeCommand("request-completion", {
    bookingId: input.bookingId,
  });
}
