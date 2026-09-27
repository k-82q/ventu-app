/**
 * Cliente API. Las lecturas de catálogo ahora vienen de Supabase
 * (catalog.ts + catalog-providers.ts). El resto sigue con mocks
 * hasta sus respectivos OBS.
 * Las mutaciones financieras NUNCA se resuelven en el cliente.
 */

import {
  addresses,
  earnings,
  initialBookings,
  jobRequests,
  maestroVisits,
  notificationPrefs,
  notifications,
  paymentMethods,
  providers,
  slotsByProvider,
  userProfile,
} from "./mock";
import type {
  Address,
  AppNotification,
  Booking,
  Earnings,
  JobRequest,
  MaestroVisit,
  NotificationPref,
  PaymentMethod,
  TimeSlot,
  UserProfile,
} from "./types";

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

const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));

let bookings: Booking[] = [...initialBookings];

/* ── Modo maestro ─────────────────────────────────────────────── */

let requests: JobRequest[] = [...jobRequests];
let visits: MaestroVisit[] = [...maestroVisits];

export async function getMaestroVisits(): Promise<MaestroVisit[]> {
  await delay();
  return visits;
}

export async function getJobRequests(): Promise<JobRequest[]> {
  await delay();
  return requests;
}

export async function respondJobRequest(input: {
  requestId: string;
  action: "accept" | "reject";
}): Promise<void> {
  await delay(400);
  const req = requests.find((r) => r.id === input.requestId);
  if (!req) throw new Error("La solicitud ya no está disponible.");
  requests = requests.filter((r) => r.id !== input.requestId);
  if (input.action === "accept") {
    visits = [
      ...visits,
      {
        id: `v-${req.id}`,
        clientInitials: req.clientInitials,
        clientName: req.clientName,
        address: req.comuna,
        slotLabel: req.slotLabel,
        serviceName: req.serviceName,
        status: "confirmed",
      },
    ];
  }
}

export async function getEarnings(): Promise<Earnings> {
  await delay();
  return earnings;
}

export async function getSlots(providerId: string): Promise<TimeSlot[]> {
  await delay(100);
  return slotsByProvider[providerId] ?? [];
}

export async function getAddresses(): Promise<Address[]> {
  await delay(100);
  return addresses;
}

/* ── Cuenta del cliente ───────────────────────────────────────── */

export async function getUserProfile(): Promise<UserProfile> {
  await delay(120);
  return userProfile;
}

export async function getPaymentMethods(): Promise<PaymentMethod[]> {
  await delay(120);
  return paymentMethods;
}

export async function getNotificationPrefs(): Promise<NotificationPref[]> {
  await delay(120);
  return notificationPrefs;
}

export async function getNotifications(): Promise<AppNotification[]> {
  await delay(150);
  return notifications;
}

export async function getBookings(): Promise<Booking[]> {
  await delay();
  return bookings;
}

export async function getBooking(id: string): Promise<Booking | undefined> {
  await delay(120);
  return bookings.find((b) => b.id === id);
}

export interface CreateBookingInput {
  providerId: string;
  slotLabel: string;
  addressLine: string;
  phone: string;
  /** Clave de idempotencia: el backend real la exige. */
  idempotencyKey: string;
}

export async function createBooking(input: CreateBookingInput): Promise<Booking> {
  await delay(600);
  const provider = providers.find((p) => p.id === input.providerId);
  if (!provider) throw new Error("El maestro seleccionado ya no está disponible.");

  const existing = bookings.find((b) => b.id === input.idempotencyKey);
  if (existing) return existing;

  const booking: Booking = {
    id: input.idempotencyKey,
    providerId: provider.id,
    providerName: provider.name,
    providerInitials: provider.initials,
    trade: provider.trade,
    slotLabel: input.slotLabel,
    addressLine: input.addressLine,
    amountClp: provider.visitPriceClp,
    status: "requested",
    paymentStatus: "authorized_or_held",
    confirmationStatus: "not_requested",
  };
  bookings = [booking, ...bookings];
  return booking;
}

export interface ConfirmCompletionInput {
  bookingId: string;
  /** Clave de idempotencia: firmar dos veces no libera dos veces. */
  idempotencyKey: string;
}

/**
 * Firmar la conformidad. Es el comando financiero sensible: libera el
 * pago retenido al maestro. En producción NUNCA se resuelve en el
 * cliente — va por Edge Function con idempotencia y máquina de estados
 * del backend; aquí solo se simula la transición.
 */
export async function confirmCompletion(input: ConfirmCompletionInput): Promise<Booking> {
  await delay(600);
  const b = bookings.find((x) => x.id === input.bookingId);
  if (!b) throw new Error("La reserva ya no está disponible.");
  /* Idempotente: si ya está firmada, devolvemos el estado actual. */
  if (b.confirmationStatus === "confirmed") return b;
  if (b.confirmationStatus !== "pending") {
    throw new Error("Esta visita aún no está lista para firmar la conformidad.");
  }
  const updated: Booking = {
    ...b,
    status: "completed",
    paymentStatus: "released",
    confirmationStatus: "confirmed",
    etaNote: undefined,
  };
  bookings = bookings.map((x) => (x.id === b.id ? updated : x));
  return updated;
}
