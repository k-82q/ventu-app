import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  REVIEW_COMMENT_MAX,
  REVIEW_ERROR_MESSAGE,
  canOfferReview,
  reviewCommentError,
  reviewErrorCode,
  reviewErrorMessage,
  reviewRatingError,
} from "../src/features/booking/review.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Estrellas 1–5 enteras; 0 = sin elegir.
assert.equal(reviewRatingError(0), "required");
for (const r of [1, 2, 3, 4, 5]) assert.equal(reviewRatingError(r), undefined);
assert.equal(reviewRatingError(6), "out_of_range");
assert.equal(reviewRatingError(-1), "out_of_range");
assert.equal(reviewRatingError(2.5), "out_of_range");

// Comentario opcional; máximo sobre el texto crudo.
assert.equal(REVIEW_COMMENT_MAX, 500);
assert.equal(reviewCommentError(""), undefined);
assert.equal(reviewCommentError("x".repeat(500)), undefined);
assert.equal(reviewCommentError("x".repeat(501)), "too_long");

// Solo se ofrece reseñar una reserva completada sin reseña previa.
assert.equal(canOfferReview("completed", false), true);
assert.equal(canOfferReview("completed", true), false);
for (const status of ["requested", "accepted", "in_progress", "completion_requested", "cancelled", "rejected"]) {
  assert.equal(canOfferReview(status, false), false);
}

// Clasificación y copy del error.
class Offline extends Error { constructor() { super("x"); this.name = "OfflineActionError"; } }
assert.equal(reviewErrorCode(new Offline()), "offline");
assert.equal(reviewErrorCode(new Error('duplicate key value violates unique constraint "reviews_booking_id_key"')), "already");
assert.equal(reviewErrorCode(new Error("review requires a confirmed booking")), "not_eligible");
assert.equal(reviewErrorCode(new Error("algo genérico")), "default");
for (const key of ["already", "not_eligible", "offline", "default"]) assert.ok(REVIEW_ERROR_MESSAGE[key]?.trim(), `copy for ${key}`);
assert.equal(reviewErrorMessage(new Offline()), REVIEW_ERROR_MESSAGE.offline);
assert.equal(reviewErrorMessage(new Error("duplicate")), REVIEW_ERROR_MESSAGE.already);

// API: insert directo con client_id del usuario; lectura mapea maybeSingle a null (no undefined).
const apiSrc = read("src/api/reviews.ts");
assert.match(apiSrc, /client_id: user\.id/);
assert.match(apiSrc, /booking_id: input\.bookingId/);
assert.match(apiSrc, /provider_id: input\.providerId/);
assert.match(apiSrc, /\.maybeSingle\(\)/);
assert.match(apiSrc, /if \(!data\) return null;/);
assert.match(read("src/api/client.ts"), /export \{ getBookingReview, createReview \} from "\.\/reviews"/);

// Hook: offline-gated, sin reintento, invalida reseña de la reserva y perfil del proveedor.
const queries = read("src/features/booking/queries.ts");
assert.match(queries, /queryKey: \["booking-review", bookingId\]/);
const hook = queries.slice(queries.indexOf("export const useCreateReview"));
assert.match(hook, /runOnlineAction\(\(\) => api\.createReview\(input\)\)/);
assert.match(hook, /retry: false/);
assert.match(hook, /networkMode: "always"/);
assert.match(hook, /queryKey: \["booking-review", input\.bookingId\]/);
assert.match(hook, /queryKey: \["provider-profile", providerId\]/);

// UI: componente propio con estrellas, usa los hooks y gatea la oferta.
const sheet = read("src/components/ReviewSheet.tsx");
assert.match(sheet, /useBookingReview/);
assert.match(sheet, /useCreateReview\(providerId\)/);
assert.match(sheet, /canOfferReview\(status, false\)/);
assert.match(sheet, /reviewErrorMessage\(create\.error\)/);
assert.match(sheet, /function StarRating/);
// Montado en el cuerpo del detalle de reserva.
assert.match(read("src/components/BookingDetailBody.tsx"), /<ReviewSheet bookingId=\{b\.id\} providerId=\{b\.providerId\} status=\{b\.status\} \/>/);

console.log("reviews tests passed");
