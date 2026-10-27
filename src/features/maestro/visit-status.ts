import type { BookingStatus, ConfirmationStatus } from "@/api/types";

export type MaestroVisitStatus = "en_route" | "confirmed" | "awaiting_confirmation" | "awaiting_client_signature" | "awaiting_support";

export function providerVisitStatus(
  status: BookingStatus,
  confirmationStatus: ConfirmationStatus = "not_requested",
  confirmationExpiresAt?: string | null,
): MaestroVisitStatus {
  if (confirmationStatus === "expired" || confirmationStatus === "blocked_by_case") {
    return "awaiting_support";
  }
  if (confirmationStatus === "confirmed" &&
      (status === "in_progress" || status === "completion_requested")) {
    return "awaiting_client_signature";
  }
  const otpExpired = confirmationStatus === "pending" && confirmationExpiresAt != null &&
    Date.parse(confirmationExpiresAt) <= Date.now();
  if (status === "in_progress" && confirmationStatus === "pending" && !otpExpired) {
    return "awaiting_confirmation";
  }
  if (status === "in_progress" && confirmationStatus === "pending" && otpExpired) {
    return "awaiting_support";
  }
  if (status === "in_progress") return "en_route";
  if (status === "completion_requested") return "awaiting_confirmation";
  return "confirmed";
}

export function providerVisitLabel(status: MaestroVisitStatus): string {
  if (status === "en_route") return "En ruta";
  if (status === "awaiting_confirmation") return "Pendiente de confirmación";
  if (status === "awaiting_client_signature") return "Pendiente de conformidad del cliente";
  if (status === "awaiting_support") return "Requiere soporte";
  return "Confirmada";
}
