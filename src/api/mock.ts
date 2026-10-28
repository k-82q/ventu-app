/**
 * Datos de demostración — Santiago RM, CLP, credencial SEC.
 * Espejan las pantallas aprobadas en «Ventu · Cliente móvil».
 * Se reemplazan por Supabase (Data API + Edge Functions) sin tocar la UI:
 * las pantallas solo conocen los hooks de src/features.
 */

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

export const categories: Category[] = [
  { id: "c1", slug: "gasfiteria", name: "Gasfitería", icon: "wrench", providerCount: 24 },
  { id: "c2", slug: "electricidad", name: "Electricidad SEC", icon: "zap", providerCount: 31 },
];

export const services: Service[] = [
  { id: "s1", categoryId: "c1", title: "Filtración y cambio de flexibles", warrantyMonths: 6, completedCount: 128, priceClp: 28000 },
  { id: "s2", categoryId: "c1", title: "Destape de desagüe con máquina", warrantyMonths: 6, completedCount: 91, priceClp: 36000 },
  { id: "s3", categoryId: "c2", title: "Tablero y protecciones diferenciales", warrantyMonths: 6, completedCount: 64, priceClp: 45000 },
  { id: "s4", categoryId: "c2", title: "Enchufes y puntos nuevos", warrantyMonths: 6, completedCount: 143, priceClp: 19000 },
];

export const providers: Provider[] = [
  {
    id: "p1", name: "Rodrigo Aravena", initials: "RA", trade: "Gasfitería", comuna: "Ñuñoa",
    rating: 4.8, reviewCount: 126, credential: "SEC Clase 3", visitPriceClp: 32000,
    nextSlot: { label: "Hoy 15:00", today: true },
  },
  {
    id: "p2", name: "Camila Fuentes", initials: "CF", trade: "Gasfitería", comuna: "Providencia",
    rating: 4.9, reviewCount: 208, credential: "SEC Clase 1", visitPriceClp: 38000,
    nextSlot: { label: "Hoy 18:30", today: true },
  },
  {
    id: "p3", name: "Héctor Muñoz", initials: "HM", trade: "Gasfitería", comuna: "Las Condes",
    rating: 4.6, reviewCount: 74, credential: "SEC Clase 3", visitPriceClp: 29500,
    nextSlot: { label: "Mañana 09:00", today: false },
  },
  {
    id: "p4", name: "Patricia Silva", initials: "PS", trade: "Gasfitería", comuna: "Santiago Centro",
    rating: 4.7, reviewCount: 152, credential: "SEC Clase 3", visitPriceClp: 34000,
    nextSlot: { label: "Mañana 11:00", today: false },
  },
];

/** Detalle de perfil (pantalla 3). Solo p1 tiene contenido curado del kit;
    el resto se deriva con datos genéricos coherentes. */
export const providerProfiles: Record<string, Omit<ProviderProfile, keyof Provider>> = {
  p1: {
    credentialNote:
      "Instalador SEC Clase 3 vigente, validado contra el registro de la SEC el 2 de septiembre de 2026. Emite boleta de honorarios.",
    stats: { services: 128, yearsActive: 9, punctuality: "96%" },
    services: [
      { id: "mock-service-1", name: "Visita diagnóstica", priceClp: 32000, note: "Se descuenta del trabajo si lo tomas" },
      { id: "mock-service-2", name: "Filtración y cambio de flexibles", priceClp: 28000, note: "Garantía de 6 meses" },
      { id: "mock-service-3", name: "Destape de desagüe con máquina", priceClp: 36000, note: "Garantía de 6 meses" },
      { id: "mock-service-4", name: "Cambio de calefont y regulación", priceClp: 52000, note: "Sin incluir el equipo" },
    ],
    photoCount: 0,
    reviews: [
      {
        rating: 5.0,
        author: "M. Pérez",
        period: "agosto",
        body: "Llegó dentro de la franja, explicó el problema del flexible y dejó todo probado antes de irse.",
      },
    ],
  },
};

/* ── Modo maestro (sesión demo: Rodrigo Aravena) ──────────────── */

export const maestroVisits: MaestroVisit[] = [
  {
    id: "v1",
    clientInitials: "MP",
    clientName: "María Paz Soto",
    clientPhone: "+56912345678",
    address: "Av. Providencia 1642, depto 704",
    scheduledAt: new Date().toISOString(),
    slotLabel: "15:00–17:00",
    serviceName: "Filtración bajo lavaplatos",
    status: "en_route",
    bookingStatus: "in_progress",
  },
  {
    id: "v2",
    clientInitials: "JL",
    clientName: "Jorge Lagos",
    clientPhone: "+56987654321",
    address: "Holanda 233, Ñuñoa",
    scheduledAt: new Date().toISOString(),
    slotLabel: "18:00–20:00",
    serviceName: "Cambio de flexibles",
    status: "confirmed",
    bookingStatus: "accepted",
  },
];

export const jobRequests: JobRequest[] = [
  {
    id: "r1",
    status: "requested",
    clientInitials: "CV",
    clientName: "Carla Venegas",
    comuna: "Providencia",
    serviceName: "Filtración en baño, urgente",
    slotLabel: "Hoy 18:00–20:00",
    amountClp: 32000,
    isNew: true,
  },
  {
    id: "r2",
    status: "requested",
    clientInitials: "AT",
    clientName: "Andrés Torres",
    comuna: "Ñuñoa",
    serviceName: "Cambio de calefont 10 L",
    slotLabel: "Mañana 09:00–11:00",
    amountClp: 52000,
    isNew: true,
  },
  {
    id: "r3",
    status: "requested",
    clientInitials: "LM",
    clientName: "Lorena Miranda",
    comuna: "Las Condes",
    serviceName: "Destape de desagüe cocina",
    slotLabel: "Mié 15:00–17:00",
    amountClp: 36000,
    isNew: false,
  },
];

export const earnings: Earnings = {
  monthLabel: "Septiembre 2026",
  monthTotalClp: 1284000,
  monthDelta: "12% más que agosto",
  heldClp: 64000,
  heldNote: "2 visitas por firmar",
  payoutNote: "Los montos liberados se depositan cada viernes en tu cuenta terminada en 4821.",
  movements: [
    { id: "m1", clientName: "María Paz Soto", serviceName: "Filtración y flexibles", dateLabel: "Hoy", amountClp: 32000, released: false },
    { id: "m2", clientName: "Jorge Lagos", serviceName: "Destape con máquina", dateLabel: "Ayer", amountClp: 36000, released: true },
    { id: "m3", clientName: "Paula Reyes", serviceName: "Cambio de calefont", dateLabel: "5 sep", amountClp: 52000, released: true },
  ],
};

export const slotsByProvider: Record<string, TimeSlot[]> = {
  p1: [
    { id: "t1", label: "Hoy 15:00–17:00" },
    { id: "t2", label: "Hoy 18:00–20:00" },
    { id: "t3", label: "Mar 09:00–11:00" },
  ],
  p2: [
    { id: "t4", label: "Hoy 18:30–20:30" },
    { id: "t5", label: "Mié 10:00–12:00" },
  ],
  p3: [
    { id: "t6", label: "Mañana 09:00–11:00" },
    { id: "t7", label: "Mañana 15:00–17:00" },
  ],
  p4: [
    { id: "t8", label: "Mañana 11:00–13:00" },
    { id: "t9", label: "Jue 09:00–11:00" },
  ],
};

export const addresses: Address[] = [
  { id: "a1", line: "Av. Providencia 1642, depto 704", detail: "Providencia · portería 24 h", label: "Casa", isDefault: true },
  { id: "a2", line: "Av. Apoquindo 4501, of. 1203", detail: "Las Condes · estacionamiento visitas", label: "Trabajo" },
];

/* ── Cuenta del cliente (sesión demo: Carlos Rueda) ───────────── */

export const userProfile: UserProfile = {
  name: "Carlos Rueda",
  initials: "CR",
  email: "carlos.rueda@correo.cl",
  phone: "+56 9 8421 3390",
  rut: "16.842.913-K",
  comuna: "Providencia",
  memberSince: "cliente desde marzo de 2026",
};

export const paymentMethods: PaymentMethod[] = [
  { id: "pm1", brand: "Visa", last4: "6411", expLabel: "12/27", holder: "Carlos Rueda", isDefault: true },
  { id: "pm2", brand: "Redcompra", last4: "0248", holder: "Carlos Rueda", isDefault: false },
];

export const notificationPrefs: NotificationPref[] = [
  { id: "np1", label: "Estado de mis visitas", description: "Cuando el maestro acepta, va en ruta o termina el trabajo.", enabled: true },
  { id: "np2", label: "Pagos y liberaciones", description: "Retenciones, liberaciones y boletas de cada reserva.", enabled: true },
  { id: "np3", label: "Recordatorios de conformidad", description: "Te avisamos si tienes una visita por firmar.", enabled: true },
  { id: "np4", label: "Novedades y promociones", description: "Nuevos oficios y descuentos en tu comuna.", enabled: false },
];

export const notifications: AppNotification[] = [
  {
    id: "n1",
    kind: "booking",
    title: "Camila Fuentes terminó el trabajo",
    body: "Revisa que todo quedó conforme y firma para liberar el pago.",
    dateLabel: "Hace 20 min",
    unread: true,
  },
  {
    id: "n2",
    kind: "booking",
    title: "Rodrigo Aravena va en ruta",
    body: "Llega en 25 min · Ñuñoa → Providencia.",
    dateLabel: "Hace 1 h",
    unread: true,
  },
  {
    id: "n3",
    kind: "payment",
    title: "Pago retenido en custodia",
    body: "Retuvimos $38.000 para tu visita con Camila Fuentes.",
    dateLabel: "Hoy 10:58",
    unread: false,
  },
  {
    id: "n4",
    kind: "system",
    title: "Tu credencial de comuna está lista",
    body: "Ya puedes reservar maestros con disponibilidad en Providencia.",
    dateLabel: "Ayer",
    unread: false,
  },
];

export const initialBookings: Booking[] = [
  {
    id: "b1",
    clientId: "demo-client",
    providerId: "p1",
    providerName: "Rodrigo Aravena",
    providerInitials: "RA",
    trade: "Gasfitería",
    slotLabel: "hoy 15:00–17:00",
    addressLine: "Av. Providencia 1642, depto 704",
    amountClp: 32000,
    status: "in_progress",
    paymentStatus: "authorized_or_held",
    confirmationStatus: "not_requested",
    etaNote: "Llega en 25 min · Ñuñoa → Providencia",
  },
  {
    id: "b2",
    clientId: "demo-client",
    providerId: "p2",
    providerName: "Camila Fuentes",
    providerInitials: "CF",
    trade: "Gasfitería",
    slotLabel: "hoy 11:00–13:00",
    addressLine: "Av. Providencia 1642, depto 704",
    amountClp: 38000,
    status: "completion_requested",
    paymentStatus: "authorized_or_held",
    confirmationStatus: "pending",
  },
];
