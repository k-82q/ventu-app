type BookingStatus = "accepted" | "rejected" | "in_progress" | "completion_requested" | "completed" | "cancelled";
type Booking = { id: string; clientId: string; providerId: string; serviceTitle: string; amountClp: number; scheduledAt: string };
type Notification = { profileId: string; kind: "booking" | "payment"; title: string; body: string; deeplink: string };

const clp = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0
});
const dateTime = new Intl.DateTimeFormat("es-CL", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Santiago"
});
// Ruta de VentuAPP (src/app/(app)/reserva/[id]).
export const bookingDeeplink = (bookingId: string) => `/reserva/${bookingId}`;
export function bookingCreatedNotification(b: Booking): Notification {
  return {
    profileId: b.providerId,
    kind: "booking",
    title: "Nueva solicitud de reserva",
    body: `«${b.serviceTitle}» para el ${dateTime.format(new Date(b.scheduledAt))}. Acéptala o recházala desde tus solicitudes.`,
    deeplink: bookingDeeplink(b.id)
  };
}
const COPY: Partial<Record<BookingStatus, { title: string; body: (service: string, byClient?: boolean) => string }>> = {
  accepted: {
    title: "Tu reserva fue aceptada",
    body: (s)=>`El maestro confirmó «${s}».`
  },
  rejected: {
    title: "Tu solicitud fue rechazada",
    body: (s)=>`El maestro no puede atender «${s}». Busca otro proveedor en el catálogo.`
  },
  in_progress: {
    title: "El servicio comenzó",
    body: (s)=>`El maestro inició «${s}».`
  },
  completion_requested: {
    title: "Confirma que el trabajo está listo",
    body: (s)=>`El maestro marcó «${s}» como terminado. Revisa y confirma la conformidad.`
  },
  completed: {
    title: "El cliente confirmó el trabajo",
    body: (s)=>`«${s}» quedó completado.`
  },
  cancelled: {
    title: "Reserva cancelada",
    body: (s, byClient)=>`${byClient ? "El cliente" : "El maestro"} canceló «${s}».`
  }
};
/**
 * Notificaciones para una transición: a la contraparte de quien la ejecutó
 * (Requirement 1.2) y, al completar, el aviso de pago liberado al proveedor
 * (Requirement 1.3). Estados sin texto (p. ej. requested) no notifican.
 */ export function bookingTransitionNotifications(b: Booking, to: BookingStatus, actorId: string): Notification[] {
  const copy = COPY[to];
  if (!copy) return [];
  const byClient = actorId === b.clientId;
  const notifications: Notification[] = [
    {
      profileId: byClient ? b.providerId : b.clientId,
      kind: "booking",
      title: copy.title,
      body: copy.body(b.serviceTitle, byClient),
      deeplink: bookingDeeplink(b.id)
    }
  ];
  if (to === "completed") {
    notifications.push({
      profileId: b.providerId,
      kind: "payment",
      title: "Pago liberado",
      body: `Liberamos ${clp.format(b.amountClp)} por «${b.serviceTitle}».`,
      deeplink: bookingDeeplink(b.id)
    });
  }
  return notifications;
}
