/**
 * Detalle de una contratación — el cierre del ciclo de custodia.
 * Contratación, pago y confirmación se muestran SEPARADOS
 * (03-arquitectura-objetivo.md): nunca una sola enumeración.
 *
 * Acción central: firmar la conformidad libera el pago retenido al
 * maestro. Es el comando financiero sensible; en producción va por
 * Edge Function idempotente y aquí se confirma en una hoja inferior
 * antes de ejecutarlo, porque es difícil de revertir.
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MapPin } from "lucide-react-native";
import { Alert as VAlert, Button, Card, SectionHeader, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { ProviderSummaryCard } from "@/components/ProviderSummaryCard";
import { StatusListCard } from "@/components/StatusListCard";
import { CustodyAmountCard } from "@/components/CustodyAmountCard";
import { SupportCaseButton } from "@/components/SupportCaseButton";
import { StickyFooter } from "@/components/StickyFooter";
import { SignConformitySheet } from "@/components/SignConformitySheet";
import { PayActionFooter } from "@/components/PayActionFooter";
import { useBooking, useConfirmCompletion } from "@/features/booking/queries";
import { useCheckoutFlow } from "@/features/booking/use-checkout-flow";
import {
  BOOKING_STATUS_LABEL,
  CONFIRMATION_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
} from "@/features/booking/constants";

type LoadedBooking = NonNullable<ReturnType<typeof useBooking>["data"]>;

export default function ReservaDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const booking = useBooking(id);
  const confirm = useConfirmCompletion();
  const checkout = useCheckoutFlow();
  const [sheet, setSheet] = React.useState(false);
  const b = booking.data;
  const canSign = b?.confirmationStatus === "pending";
  const canPay = b?.paymentStatus === "not_started" && (b.status === "requested" || b.status === "accepted");

  const onSign = () => {
    if (!b || confirm.isPending) return;
    confirm.mutate({ bookingId: b.id, expectedStatus: b.status }, { onSuccess: () => setSheet(false) });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Detalle de la reserva" />

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: space[2], gap: space[3] }}>
        {b ? <BookingDetailBody b={b} signError={confirm.isError} /> : <MissingBooking loading={booking.isPending} />}
      </ScrollView>

      {b && canSign ? (
        <StickyFooter>
          <Button variant="primary" size="lg" onPress={() => setSheet(true)}>
            {`Firmar conformidad y liberar $${b.amountClp.toLocaleString("es-CL")}`}
          </Button>
          <Text variant="caption" tone="muted">
            Al firmar confirmas que el trabajo quedó conforme. Esta acción libera el pago.
          </Text>
        </StickyFooter>
      ) : null}

      {b && canPay ? (
        <PayActionFooter
          amountClp={b.amountClp}
          pending={checkout.pending}
          error={checkout.error}
          onPay={() => checkout.pay(b.id)}
        />
      ) : null}

      {b ? (
        <SignConformitySheet
          visible={sheet}
          amountClp={b.amountClp}
          providerName={b.providerName}
          pending={confirm.isPending}
          onConfirm={onSign}
          onClose={() => setSheet(false)}
        />
      ) : null}
    </View>
  );
}

function BookingDetailBody({ b, signError }: { b: LoadedBooking; signError: boolean }) {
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
      <CustodyAmountCard amountClp={b.amountClp} released={b.paymentStatus === "released"} providerFirstName={firstName} />
      <ConformityAlert b={b} />
      {signError ? (
        <VAlert tone="destructive" title="No pudimos firmar la conformidad">
          Revisa tu conexión y vuelve a intentarlo. No se liberó ningún pago.
        </VAlert>
      ) : null}
      {b.confirmationStatus !== "confirmed" ? <SupportCaseButton bookingId={b.id} /> : null}
    </>
  );
}

function ConformityAlert({ b }: { b: LoadedBooking }) {
  if (b.confirmationStatus === "confirmed") {
    return (
      <VAlert tone="success" title="Conformidad firmada">
        {`Liberamos el pago a ${b.providerName.split(" ")[0]}. Te enviamos la boleta al correo.`}
      </VAlert>
    );
  }
  if (b.confirmationStatus === "pending") {
    return (
      <VAlert tone="warning" title="El maestro marcó el trabajo como terminado">
        Revisa que todo quedó conforme. Al firmar, liberamos el pago retenido; si algo salió mal,
        abre un caso y el pago queda congelado.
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

function MissingBooking({ loading }: { loading: boolean }) {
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
