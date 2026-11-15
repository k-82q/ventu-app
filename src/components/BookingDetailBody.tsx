/**
 * Cuerpo del detalle de una contratación: resumen del proveedor, estados
 * separados (contratación / pago / conformidad), dirección, custodia, código
 * de confirmación y acciones (cancelar, reseñar, soporte). Extraído de la
 * pantalla para mantenerla acotada.
 */

import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { MapPin } from "lucide-react-native";
import { Alert as VAlert, Button, Card, SectionHeader, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { ProviderSummaryCard } from "@/components/ProviderSummaryCard";
import { StatusListCard } from "@/components/StatusListCard";
import { CustodyAmountCard } from "@/components/CustodyAmountCard";
import { SupportCaseButton } from "@/components/SupportCaseButton";
import { CancelBookingSheet } from "@/components/CancelBookingSheet";
import { ReviewSheet } from "@/components/ReviewSheet";
import { useBooking } from "@/features/booking/queries";
import {
  BOOKING_STATUS_LABEL,
  CONFIRMATION_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
} from "@/features/booking/constants";

type LoadedBooking = NonNullable<ReturnType<typeof useBooking>["data"]>;

export function BookingDetailBody({
  b,
  otpExpired,
  signError,
  signOfflineError,
  confirmationCode,
  confirmationCodeUnavailable,
  confirmationCodeLoading,
  onRetryConfirmationCode,
}: {
  b: LoadedBooking;
  otpExpired: boolean;
  signError: boolean;
  signOfflineError: boolean;
  confirmationCode?: { code: string; expiresAt: string };
  confirmationCodeUnavailable: boolean;
  confirmationCodeLoading: boolean;
  onRetryConfirmationCode: () => Promise<unknown>;
}) {
  const c = useTheme();
  const router = useRouter();
  const firstName = b.providerName.split(" ")[0];
  return (
    <>
      <ProviderSummaryCard
        initials={b.providerInitials}
        name={b.providerName}
        subtitle={`${b.trade} · ${b.slotLabel}`}
        actionLabel="Ver perfil"
        onAction={() => router.push({ pathname: "/provider/[id]", params: { id: b.providerId } })}
      />
      <View style={{ gap: space[2] }}>
        <SectionHeader title="Estado" />
        <StatusListCard
          rows={[
            { label: "Contratación", ...BOOKING_STATUS_LABEL[b.status] },
            { label: "Pago", ...PAYMENT_STATUS_LABEL[b.paymentStatus] },
            { label: "Conformidad", ...CONFIRMATION_STATUS_LABEL[b.confirmationStatus] },
          ]}
        />
      </View>
      <View style={{ gap: space[2] }}>
        <SectionHeader title="Dirección de la visita" />
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: space[3] }}>
          <MapPin size={18} color={c.primarySubtleForeground} strokeWidth={2} />
          <Text variant="body" style={{ flex: 1, minWidth: 0 }}>{b.addressLine}</Text>
        </Card>
      </View>
      <CustodyAmountCard amountClp={b.amountClp} released={b.paymentStatus === "released"} paymentStatus={b.paymentStatus} providerFirstName={firstName} />
      {b.confirmationStatus === "pending" && !otpExpired && (confirmationCode || confirmationCodeUnavailable) ? (
        <ConfirmationCodeCard
          code={confirmationCode}
          unavailable={confirmationCodeUnavailable}
          loading={confirmationCodeLoading}
          onRetry={onRetryConfirmationCode}
        />
      ) : null}
      <ConformityAlert b={b} otpExpired={otpExpired} />
      {signError ? (
        <VAlert tone="destructive" title="No pudimos firmar la conformidad">
          Revisa tu conexión y vuelve a intentarlo. No se liberó ningún pago.
        </VAlert>
      ) : null}
      {signOfflineError ? (
        <VAlert tone="warning" title="Sin conexión">
          Necesitas conexión para confirmar la conformidad. No se completó la reserva.
        </VAlert>
      ) : null}
      <CancelBookingSheet bookingId={b.id} status={b.status} />
      <ReviewSheet bookingId={b.id} providerId={b.providerId} status={b.status} />
      {b.confirmationStatus !== "confirmed" || (b.status === "completion_requested" && b.confirmationStatus === "confirmed") ? <SupportCaseButton bookingId={b.id} /> : null}
    </>
  );
}

function ConfirmationCodeCard({
  code,
  unavailable,
  loading,
  onRetry,
}: {
  code?: { code: string; expiresAt: string };
  unavailable: boolean;
  loading: boolean;
  onRetry: () => Promise<unknown>;
}) {
  return (
    <Card style={{ gap: space[2] }}>
      <Text variant="title">Código de confirmación</Text>
      {code ? (
        <>
          <Text variant="bodySm" tone="muted">
            Compártelo con tu maestro para confirmar el término del servicio.
          </Text>
          <Text variant="display" accessibilityLabel="Código de confirmación de seis dígitos">
            {code.code}
          </Text>
          <Text variant="caption" tone="muted">
            Vence {new Date(code.expiresAt).toLocaleString("es-CL")}
          </Text>
        </>
      ) : unavailable ? (
        <>
          <Text variant="bodySm" tone="muted">
            El código no está disponible. Puede haber vencido o ya haber sido confirmado.
          </Text>
          <Button variant="outline" size="sm" loading={loading} onPress={() => void onRetry()}>
            Actualizar código
          </Button>
        </>
      ) : null}
    </Card>
  );
}

function ConformityAlert({ b, otpExpired }: { b: LoadedBooking; otpExpired: boolean }) {
  if (b.status === "completed") {
    return (
      <VAlert tone="success" title="Conformidad firmada">
        {b.paymentStatus === "released"
          ? `El backend confirmó el pago liberado a ${b.providerName.split(" ")[0]}.`
          : "Servicio completado. El backend aún no informa una liberación de pago."}
      </VAlert>
    );
  }
  if (otpExpired) {
    return (
      <VAlert tone="warning" title="Código vencido">
        El proveedor puede solicitar un nuevo código antes de que puedas firmar la conformidad.
      </VAlert>
    );
  }
  if (b.confirmationStatus === "pending") {
    return (
      <VAlert tone="warning" title="Confirmación pendiente">
        El proveedor debe ingresar el código recibido por el cliente antes de habilitar la firma de conformidad.
      </VAlert>
    );
  }
  if (b.confirmationStatus === "blocked_by_case") {
    return (
      <VAlert tone="destructive" title="Confirmación bloqueada">
        Se alcanzó el límite de intentos. Abre un caso de soporte para continuar.
      </VAlert>
    );
  }
  if (b.confirmationStatus === "confirmed" &&
      (b.status === "in_progress" || b.status === "completion_requested")) {
    return (
      <VAlert tone="warning" title="Código verificado: falta tu conformidad">
        Revisa que todo quedó conforme. La firma registra tu conformidad; el estado del pago se procesa y muestra por separado.
      </VAlert>
    );
  }
  if (b.status === "in_progress") {
    return (
      <VAlert tone="neutral" title="Visita en curso">
        Cuando el maestro termine, podrás revisar y firmar la conformidad desde aquí.
      </VAlert>
    );
  }
  return null;
}

export function MissingBooking({ loading }: { loading: boolean }) {
  if (loading) {
    return (
      <View style={{ gap: space[3] }}>
        <Skeleton w="100%" h={68} />
        <Skeleton w="100%" h={140} />
        <Skeleton w="100%" h={90} />
      </View>
    );
  }
  return (
    <Card style={{ gap: space[1] }}>
      <Text variant="title">No encontramos esta reserva</Text>
      <Text variant="bodySm" tone="muted">
        Puede que se haya cancelado. Vuelve a Reservas para revisar el listado.
      </Text>
    </Card>
  );
}
