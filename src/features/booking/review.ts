/**
 * Lógica pura de la reseña del cliente (OBS-86). La validación real vive en
 * la base: RLS `reviews_insert_client` + trigger `validate_confirmed_review`
 * (reserva completada, confirmada y única por reserva). Aquí solo gateamos la
 * oferta en la UI y tipamos el error para mostrarlo. No es mutación financiera.
 */

export const REVIEW_COMMENT_MAX = 500;

export type ReviewRatingError = "required" | "out_of_range";

/** Estrellas 1–5 enteras; 0 = sin elegir. */
export function reviewRatingError(rating: number): ReviewRatingError | undefined {
  if (!rating) return "required";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return "out_of_range";
  return undefined;
}

/** Comentario opcional; máximo sobre el texto crudo, como el motivo de cancelación. */
export function reviewCommentError(comment: string): "too_long" | undefined {
  return comment.length > REVIEW_COMMENT_MAX ? "too_long" : undefined;
}

/** Solo se ofrece reseñar una reserva completada que aún no tiene reseña. */
export function canOfferReview(status: string, hasReview: boolean): boolean {
  return status === "completed" && !hasReview;
}

export const REVIEW_ERROR_MESSAGE: Record<string, string> = {
  already: "Ya dejaste una reseña para esta contratación.",
  not_eligible: "Solo puedes reseñar una contratación completada y confirmada.",
  offline: "Necesitas conexión para enviar tu reseña. No se envió nada.",
  default: "No pudimos enviar tu reseña. Intenta de nuevo.",
};

/** Clasifica el error del INSERT: offline, duplicado (unique), validación o genérico. */
export function reviewErrorCode(error: unknown): string {
  if (error instanceof Error && error.name === "OfflineActionError") return "offline";
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (message.includes("duplicate") || message.includes("23505") || message.includes("unique")) return "already";
  if (message.includes("review_requires") || message.includes("not_eligible") || message.includes("confirmed")) return "not_eligible";
  return "default";
}

export function reviewErrorMessage(error: unknown): string {
  return REVIEW_ERROR_MESSAGE[reviewErrorCode(error)] ?? REVIEW_ERROR_MESSAGE.default;
}
