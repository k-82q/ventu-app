/**
 * Botón + hoja para cancelar una reserva (cliente o maestro) vía `booking-cancel`.
 * Solo muestra lo que devuelve el backend: no calcula montos ni ventanas.
 */

import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Alert as VAlert, BottomSheet, Button, Field, Input, Text } from "@/theme/components.native";
import { space } from "@/theme/tokens";
import { useCancelBooking } from "@/features/booking/queries";
import { PAYMENT_STATUS_LABEL } from "@/features/booking/constants";
import {
  CANCEL_REASON_ERROR,
  CANCEL_REASON_MAX,
  CANCEL_RESULT_NOTE,
  type CancelAttempt,
  cancelAttempt,
  cancelErrorCode,
  cancelErrorMessage,
  cancelErrorOutcome,
  cancelReasonError,
  canOfferCancel,
} from "@/features/booking/cancel-booking";
import type { BookingCancellation } from "@/api/client";
import type { BookingStatus } from "@/api/types";

export function CancelBookingSheet({ bookingId, status }: { bookingId: string; status: BookingStatus }) {
  const router = useRouter();
  const cancel = useCancelBooking();
  const attempt = React.useRef<CancelAttempt | undefined>(undefined);
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [touched, setTouched] = React.useState(false);
  const [result, setResult] = React.useState<BookingCancellation>();
  const reasonError = cancelReasonError(reason);
  const errorCode = cancel.error ? cancelErrorCode(cancel.error) : undefined;

  const close = () => {
    if (cancel.isPending) return;
    attempt.current = undefined;
    setReason("");
    setTouched(false);
    setResult(undefined);
    cancel.reset();
    setOpen(false);
  };

  const submit = () => {
    setTouched(true);
    if (reasonError || cancel.isPending) return;
    attempt.current = cancelAttempt(attempt.current, reason, () => crypto.randomUUID());
    cancel.mutate(
      { bookingId, reason, idempotencyKey: attempt.current.idempotencyKey },
      {
        onSuccess: setResult,
        onError: (error) => {
          if (cancelErrorOutcome(cancelErrorCode(error)) === "refresh") cancel.invalidate(bookingId);
        },
      },
    );
  };

  const openSupport = () => {
    close();
    router.push({ pathname: "/soporte", params: { bookingId } });
  };

  if (!canOfferCancel(status) && !open) return null;
  return (
    <>
      {canOfferCancel(status) ? <Button variant="outline" size="md" onPress={() => setOpen(true)}>Cancelar reserva</Button> : null}
      <BottomSheet visible={open} onClose={close} title="Cancelar reserva">
        {result ? (
          <CancelResult result={result} onClose={close} />
        ) : (
          <CancelForm
            reason={reason}
            onChangeReason={setReason}
            reasonError={touched ? reasonError : undefined}
            pending={cancel.isPending}
            error={cancel.error ? { code: errorCode, message: cancelErrorMessage(cancel.error) } : undefined}
            onSubmit={submit}
            onClose={close}
            onSupport={openSupport}
          />
        )}
      </BottomSheet>
    </>
  );
}

function CancelForm({ reason, onChangeReason, reasonError, pending, error, onSubmit, onClose, onSupport }: {
  reason: string;
  onChangeReason: (value: string) => void;
  reasonError?: keyof typeof CANCEL_REASON_ERROR;
  pending: boolean;
  error?: { code?: string; message: string };
  onSubmit: () => void;
  onClose: () => void;
  onSupport: () => void;
}) {
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="bodySm" tone="muted">
        Cuéntanos por qué cancelas. Si corresponde un reembolso, Ventu lo determina según la política de cancelación.
      </Text>
      <Field label="Motivo" hint={`${reason.length}/${CANCEL_REASON_MAX}`} error={reasonError ? CANCEL_REASON_ERROR[reasonError] : undefined}>
        <Input
          value={reason}
          onChangeText={onChangeReason}
          placeholder="Ej.: no podré estar en casa ese día"
          multiline
          editable={!pending}
          error={!!reasonError}
          style={{ height: 96, textAlignVertical: "top", paddingTop: space[2] }}
        />
      </Field>
      {error ? <CancelError code={error.code} message={error.message} onSupport={onSupport} /> : null}
      <Button variant="destructive" size="lg" loading={pending} disabled={pending} onPress={onSubmit}>
        Confirmar cancelación
      </Button>
      <Button variant="outline" size="md" disabled={pending} onPress={onClose}>Volver</Button>
    </View>
  );
}

function CancelError({ code, message, onSupport }: { code?: string; message: string; onSupport: () => void }) {
  if (cancelErrorOutcome(code) !== "support") {
    return <VAlert tone="destructive" title="No se canceló la reserva">{message}</VAlert>;
  }
  return (
    <View style={{ gap: space[2] }}>
      <VAlert tone="warning" title="Esta reserva necesita soporte">{message}</VAlert>
      <Button variant="secondary" size="md" onPress={onSupport}>Abrir un caso</Button>
    </View>
  );
}

function CancelResult({ result, onClose }: { result: BookingCancellation; onClose: () => void }) {
  const payment = PAYMENT_STATUS_LABEL[result.paymentStatus];
  const note = CANCEL_RESULT_NOTE[result.paymentStatus];
  return (
    <View style={{ gap: space[3] }}>
      <VAlert tone="success" title="Reserva cancelada" />
      <Text variant="body">{`Pago: ${payment.text}`}</Text>
      {note ? <Text variant="bodySm" tone="muted">{note}</Text> : null}
      <Button variant="outline" size="md" onPress={onClose}>Volver</Button>
    </View>
  );
}
