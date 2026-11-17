/**
 * Reseñas del cliente. Lectura e inserción directa vía RLS
 * (`reviews_select_auth`, `reviews_insert_client`); el trigger
 * `validate_confirmed_review` (OBS-86) exige reserva completada y confirmada,
 * y la unicidad por reserva. No es mutación financiera (R-02 no aplica), igual
 * que el alta de direcciones.
 */

import { supabase } from "@/lib/supabase";

export interface BookingReview {
  rating: number;
  comment: string;
  createdAt: string;
}

export interface CreateReviewInput {
  bookingId: string;
  providerId: string;
  rating: number;
  comment: string;
}

export async function getBookingReview(bookingId: string): Promise<BookingReview | null> {
  const { data, error } = await supabase
    .from("reviews")
    .select("rating, comment, created_at")
    .eq("booking_id", bookingId)
    .maybeSingle();
  if (error) throw new Error(`Reseña: ${error.message}`);
  if (!data) return null;
  return { rating: data.rating, comment: data.comment, createdAt: data.created_at };
}

export async function createReview(input: CreateReviewInput): Promise<BookingReview> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { data, error } = await supabase
    .from("reviews")
    .insert({
      booking_id: input.bookingId,
      client_id: user.id,
      provider_id: input.providerId,
      rating: input.rating,
      comment: input.comment.trim(),
    })
    .select("rating, comment, created_at")
    .single();
  if (error) throw new Error(`Reseña: ${error.message}`);
  return { rating: data.rating, comment: data.comment, createdAt: data.created_at };
}
