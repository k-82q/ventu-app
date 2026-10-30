/**
 * Etiquetas de UI para los tres estados de una contratación.
 * Contratación, pago y confirmación se muestran SEPARADOS
 * (03-arquitectura-objetivo.md): nunca una sola enumeración.
 */

import type { BookingStatus, ConfirmationStatus, PaymentStatus } from "@/api/types";

export type StatusTone = "success" | "warning" | "destructive" | "neutral";
export type StatusLabel = { text: string; tone: StatusTone };

export const BOOKING_STATUS_LABEL: Record<BookingStatus, StatusLabel> = {
  requested: { text: "Solicitada", tone: "neutral" },
  accepted: { text: "Aceptada", tone: "success" },
  in_progress: { text: "En curso", tone: "success" },
  completion_requested: { text: "Trabajo terminado", tone: "warning" },
  completed: { text: "Completada", tone: "success" },
  rejected: { text: "Rechazada", tone: "destructive" },
  cancelled: { text: "Cancelada", tone: "neutral" },
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, StatusLabel> = {
  not_started: { text: "Sin iniciar", tone: "neutral" },
  pending: { text: "En proceso", tone: "warning" },
  authorized_or_held: { text: "Retenido en custodia", tone: "neutral" },
  paid: { text: "Pagado", tone: "success" },
  release_pending: { text: "Liberación en proceso", tone: "warning" },
  released: { text: "Liberado al maestro", tone: "success" },
  failed: { text: "Fallido", tone: "destructive" },
  cancelled: { text: "Cancelado", tone: "neutral" },
  refund_pending: { text: "Reembolso en proceso", tone: "warning" },
  partially_refunded: { text: "Reembolso parcial confirmado", tone: "neutral" },
  refunded: { text: "Reembolsado", tone: "neutral" },
};

export const CONFIRMATION_STATUS_LABEL: Record<ConfirmationStatus, StatusLabel> = {
  not_requested: { text: "Aún no solicitada", tone: "neutral" },
  pending: { text: "Confirmación pendiente", tone: "warning" },
  confirmed: { text: "Código verificado", tone: "success" },
  expired: { text: "Vencida", tone: "destructive" },
  blocked_by_case: { text: "Bloqueada por un caso", tone: "destructive" },
};
