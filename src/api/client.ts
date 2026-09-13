/**
 * Cliente API. Hoy sirve datos mock con latencia simulada; mañana estas
 * mismas firmas llaman a Supabase (lecturas RLS) y Edge Functions
 * (comandos sensibles: crear reserva idempotente, pagar, confirmar).
 * Las mutaciones financieras NUNCA se resuelven en el cliente.
 */

import {
  addresses,
  categories,
  earnings,
  initialBookings,
  jobRequests,
  maestroVisits,
  notificationPrefs,
  notifications,
  paymentMethods,
  providerProfiles,
  providers,
  services,
  slotsByProvider,
  userProfile,
} from "./mock";
import type {
  Address,
  AppNotification,
  Booking,
  Category,
  Earnings,
  JobRequest,
  MaestroVisit,
  NotificationPref,
  PaymentMethod,
  Provider,
  ProviderProfile,
  Service,
  TimeSlot,
  UserProfile,
} from "./types";

const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));

/* Estado en memoria de la sesión de demo. */
let bookings: Booking[] = [...initialBookings];

export async function getCategories(): Promise<Category[]> {
  await delay();
  return categories;
}

export async function getServicesByCategory(categoryId: string): Promise<Service[]> {
  await delay();
  return services.filter((s) => s.categoryId === categoryId);
}

export async function getCategoryBySlug(slug: string): Promise<Category | undefined> {
  await delay(100);
  return categories.find((c) => c.slug === slug);
}

export interface FeaturedService extends Service {
  categoryIcon: Category["icon"];
  categorySlug: string;
}

/** Servicios más pedidos, mezclados entre oficios: la portada no
    repite las categorías que ya viven en la cuadrícula de arriba. */
export async function getFeaturedServices(): Promise<FeaturedService[]> {
  await delay();
  return services
    .map((s) => {
      const cat = categories.find((c) => c.id === s.categoryId)!;
      return { ...s, categoryIcon: cat.icon, categorySlug: cat.slug };
    })
    .sort((a, b) => b.completedCount - a.completedCount)
    .slice(0, 4);
}

export async function getProvidersByCategory(_slug: string): Promise<Provider[]> {
  await delay();
  return providers;
}

export async function getProvider(id: string): Promise<Provider | undefined> {
  await delay(100);
  return providers.find((p) => p.id === id);
}

export async function getProviderProfile(id: string): Promise<ProviderProfile | undefined> {
  await delay();
  const base = providers.find((p) => p.id === id);
  if (!base) return undefined;
  const detail = providerProfiles[id] ?? {
    credentialNote: `Instalador ${base.credential ?? "certificado"} vigente, validado contra el registro de la SEC. Emite boleta de honorarios.`,
    stats: { services: base.reviewCount, yearsActive: 5, punctuality: "94%" },
    services: [
      { name: "Visita diagnóstica", priceClp: base.visitPriceClp, note: "Se descuenta del trabajo si lo tomas" },
    ],
    photoCount: 0,
    reviews: [],
  };
  return { ...base, ...detail };
}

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
