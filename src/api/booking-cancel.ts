/**
 * Cancelación de reserva (cliente o maestro) vía `booking-cancel`.
 * El backend decide ventana, monto y reembolso; el cliente solo muestra su respuesta.
 */

import { invokeCommand } from "@/lib/commands";
import type { BookingStatus, PaymentStatus } from "./types";

export type RefundOperationStatus = "pending" | "processing" | "succeeded" | "failed" | "unknown";

export interface BookingCancellation {
  bookingId: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  refundId?: string;
  refundStatus?: RefundOperationStatus;
  policyVersion?: string;
}

export interface CancelBookingInput {
  bookingId: string;
  reason: string;
  /** Una por intento: se reutiliza en el reintento manual y cambia si cambia el motivo. */
  idempotencyKey: string;
}

export function cancelBooking(input: CancelBookingInput): Promise<BookingCancellation> {
  return invokeCommand<"booking-cancel", BookingCancellation>("booking-cancel", {
    bookingId: input.bookingId,
    reason: input.reason,
  }, { idempotencyKey: input.idempotencyKey });
}
