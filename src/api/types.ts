/**
 * Contratos de dominio del MVP (03-arquitectura-objetivo.md).
 * Estados separados: contratación, pago y confirmación no se mezclan.
 * Cuando exista el backend Supabase, estos tipos se comparten/derivan
 * de los contratos versionados; la UI no debe inventar estados.
 */

export type BookingStatus =
  | "requested"
  | "accepted"
  | "in_progress"
  | "completion_requested"
  | "completed"
  | "rejected"
  | "cancelled";

export type PaymentStatus =
  | "not_started"
  | "pending"
  | "authorized_or_held"
  | "paid"
  | "release_pending"
  | "released"
  | "failed"
  | "cancelled"
  | "refund_pending"
  | "partially_refunded"
  | "refunded";

export type ConfirmationStatus =
  | "not_requested"
  | "pending"
  | "confirmed"
  | "expired"
  | "blocked_by_case";

export type OnboardingStatus = "started" | "docs_pending" | "complete";

export type AvailabilityState = "loading" | "available" | "empty" | "error";

export interface ProviderOnboarding {
  status: OnboardingStatus;
  payoutReady: boolean;
  hasBankAccount: boolean;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  icon: "wrench" | "zap" | "key" | "paintbrush";
  providerCount: number;
}

export interface Service {
  id: string;
  categoryId: string;
  title: string;
  warrantyMonths: number;
  completedCount: number;
  /** CLP como entero. Nunca punto flotante. */
  priceClp: number;
}

export interface Provider {
  id: string;
  name: string;
  initials: string;
  trade: string;
  comuna: string;
  rating: number;
  reviewCount: number;
  /** Credencial verificable, p. ej. "SEC Clase 3". */
  credential?: string;
  visitPriceClp: number;
  selectedServiceName?: string;
  availabilityServiceId?: string;
  availabilityState?: AvailabilityState;
  availabilityError?: string;
  nextSlot: { label: string; today: boolean };
}

export interface ProviderService {
  id: string;
  name: string;
  priceClp: number;
  note: string;
}

export interface Review {
  rating: number;
  author: string;
  period: string;
  body: string;
}

/** Detalle que justifica la reserva (pantalla 3 del kit cliente). */
export interface ProviderProfile extends Provider {
  credentialNote: string;
  stats: { services: number; yearsActive: number; punctuality: string };
  services: ProviderService[];
  /** Sin fotografía entregada los marcos van vacíos a propósito. */
  photoCount: number;
  reviews: Review[];
}

/* ── Modo maestro ─────────────────────────────────────────────── */

export interface MaestroVisit {
  id: string;
  clientInitials: string;
  clientName: string;
  /** Móvil del cliente para coordinar la visita; vacío si no lo dejó. */
  clientPhone: string;
  address: string;
  /** ISO timestamp crudo (`bookings.scheduled_at`); úsalo para agrupar por día. */
  scheduledAt: string;
  slotLabel: string;
  serviceName: string;
  status: "en_route" | "confirmed" | "awaiting_confirmation" | "awaiting_client_signature" | "awaiting_support";
  /** Estado real de la reserva (CAS de `booking-transition`). */
  bookingStatus: BookingStatus;
}

export interface JobRequest {
  id: string;
  status: BookingStatus;
  clientInitials: string;
  clientName: string;
  comuna: string;
  serviceName: string;
  slotLabel: string;
  amountClp: number;
  isNew: boolean;
}

/** Transiciones que el backend permite ahora mismo para esa reserva (`booking-permissions`). */
export interface BookingPermission {
  bookingId: string;
  status: BookingStatus;
  allowedTransitions: BookingStatus[];
}

export interface Movement {
  id: string;
  clientName: string;
  serviceName: string;
  dateLabel: string;
  amountClp: number;
  released: boolean;
}

export interface Earnings {
  monthLabel: string;
  monthTotalClp: number;
  monthDelta: string;
  heldClp: number;
  heldNote: string;
  payoutNote: string;
  movements: Movement[];
}

export interface FeaturedService extends Service {
  categoryIcon: Category["icon"];
  categorySlug: string;
}

export interface TimeSlot {
  id: string;
  label: string;
}

export interface ResolvedTimeSlot extends TimeSlot {
  serviceId: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  localDate: string;
  available: boolean;
}

export interface Address {
  id: string;
  line: string;
  detail: string;
  /** Alias corto: "Casa", "Trabajo". */
  label?: string;
  isDefault?: boolean;
}

/* ── Cuenta del cliente ───────────────────────────────────────── */

export interface UserProfile {
  name: string;
  initials: string;
  email: string;
  phone: string;
  /** RUT chileno formateado, p. ej. "16.842.913-K". */
  rut: string;
  comuna: string;
  memberSince: string;
}

/** Capacidades de la cuenta (profiles.is_provider / is_admin). Una misma
    cuenta puede ser cliente y maestro. */
export interface UserRoles {
  isProvider: boolean;
  isAdmin: boolean;
}

export interface PaymentMethod {
  id: string;
  brand: "Visa" | "Mastercard" | "Redcompra";
  last4: string;
  /** Vencimiento "MM/AA". Redcompra (débito) no lo usa. */
  expLabel?: string;
  holder: string;
  isDefault: boolean;
}

export interface NotificationPref {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
}

export interface AppNotification {
  id: string;
  kind: "booking" | "payment" | "system";
  title: string;
  body: string;
  deeplink?: string;
  dateLabel: string;
  unread: boolean;
}

export interface Booking {
  id: string;
  clientId: string;
  providerId: string;
  providerName: string;
  providerInitials: string;
  trade: string;
  slotLabel: string;
  addressLine: string;
  amountClp: number;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  confirmationStatus: ConfirmationStatus;
  /** Señal emitida por backend; sólo orienta la UI, nunca autoriza una mutación. */
  confirmationExpiresAt?: string;
  /** Texto operativo tipo "Llega en 25 min · Ñuñoa → Providencia". */
  etaNote?: string;
}

export interface Comuna {
  id: string;
  name: string;
}
