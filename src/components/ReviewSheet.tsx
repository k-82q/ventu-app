/**
 * Botón + hoja para que el cliente deje una reseña tras una contratación
 * completada (OBS-86). La validación real la hace la base (RLS + trigger);
 * aquí solo gateamos la oferta y mostramos la reseña existente si ya la hay.
 */

import React from "react";
import { Pressable, View } from "react-native";
import { Alert as VAlert, BottomSheet, Button, Field, Input, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { useBookingReview, useCreateReview } from "@/features/booking/queries";
import {
  REVIEW_COMMENT_MAX,
  canOfferReview,
  reviewCommentError,
  reviewErrorMessage,
  reviewRatingError,
} from "@/features/booking/review";
import type { BookingStatus } from "@/api/types";

function StarRating({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled?: boolean }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: space[2] }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} disabled={disabled} hitSlop={6} onPress={() => onChange(n)}
          accessibilityRole="button" accessibilityLabel={`${n} de 5 estrellas`}>
          <Text style={{ fontSize: 30, color: n <= value ? c.primary : c.mutedForeground }}>
            {n <= value ? "★" : "☆"}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function ReviewSheet({ bookingId, providerId, status }: { bookingId: string; providerId: string; status: BookingStatus }) {
  const review = useBookingReview(bookingId);
  const create = useCreateReview(providerId);
  const [open, setOpen] = React.useState(false);
  const [rating, setRating] = React.useState(0);
  const [comment, setComment] = React.useState("");
  const [touched, setTouched] = React.useState(false);

  const ratingError = reviewRatingError(rating);
  const commentError = reviewCommentError(comment);

  const close = () => {
    if (create.isPending) return;
    setOpen(false);
    setTouched(false);
    create.reset();
  };

  const submit = () => {
    setTouched(true);
    if (ratingError || commentError || create.isPending) return;
    create.mutate({ bookingId, providerId, rating, comment }, { onSuccess: close });
  };

  if (review.data) return <ReviewDone rating={review.data.rating} comment={review.data.comment} />;
  if (!canOfferReview(status, false)) return null;
  return (
    <>
      <Button variant="secondary" size="md" onPress={() => setOpen(true)}>Dejar reseña</Button>
      <BottomSheet visible={open} onClose={close} title="Tu reseña">
        <View style={{ gap: space[3] }}>
          <Text variant="bodySm" tone="muted">¿Cómo fue tu experiencia con este maestro? Tu reseña ayuda a otros clientes.</Text>
          <Field label="Calificación" error={touched && ratingError ? "Elige entre 1 y 5 estrellas." : undefined}>
            <StarRating value={rating} onChange={setRating} disabled={create.isPending} />
          </Field>
          <Field label="Comentario (opcional)" hint={`${comment.length}/${REVIEW_COMMENT_MAX}`}
            error={touched && commentError ? "Máximo 500 caracteres." : undefined}>
            <Input value={comment} onChangeText={setComment} placeholder="Cuenta cómo te fue" multiline
              editable={!create.isPending} error={!!(touched && commentError)}
              style={{ height: 96, textAlignVertical: "top", paddingTop: space[2] }} />
          </Field>
          {create.error ? <VAlert tone="destructive" title="No se envió tu reseña">{reviewErrorMessage(create.error)}</VAlert> : null}
          <Button variant="primary" size="lg" loading={create.isPending} disabled={create.isPending} onPress={submit}>Enviar reseña</Button>
          <Button variant="outline" size="md" disabled={create.isPending} onPress={close}>Volver</Button>
        </View>
      </BottomSheet>
    </>
  );
}

function ReviewDone({ rating, comment }: { rating: number; comment: string }) {
  return (
    <View style={{ gap: space[2] }}>
      <VAlert tone="success" title="Ya dejaste tu reseña" />
      <Text variant="body">{"★".repeat(rating)}{"☆".repeat(5 - rating)}</Text>
      {comment ? <Text variant="bodySm" tone="muted">{comment}</Text> : null}
    </View>
  );
}
