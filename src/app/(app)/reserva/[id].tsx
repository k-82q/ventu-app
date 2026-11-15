/**
 * Detalle de una contratación — el cierre del ciclo de custodia.
 * Contratación, pago y confirmación se muestran SEPARADOS
 * (03-arquitectura-objetivo.md): nunca una sola enumeración.
 *
 * Acción central: firmar la conformidad registra el cierre del servicio.
 * El estado financiero se confirma por separado; en producción va por
 * Edge Function idempotente y aquí se confirma en una hoja inferior
 * antes de ejecutarlo, porque es difícil de revertir.
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Alert as VAlert, Button, Card, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { BookingDetailBody, MissingBooking } from "@/components/BookingDetailBody";
import { ProviderOtpForm } from "@/components/ProviderOtpForm";
import { StickyFooter } from "@/components/StickyFooter";
import { SignConformitySheet } from "@/components/SignConformitySheet";
import { PayActionFooter } from "@/components/PayActionFooter";
import { useBooking, useConfirmationCode, useConfirmCompletion, useRequestNewOtp, useSignCompletion } from "@/features/booking/queries";
import { useCheckoutFlow } from "@/features/booking/use-checkout-flow";
import { useAuth } from "@/providers/AuthProvider";
import { CommandError } from "@/lib/commands";
import { hasInternetConnection } from "@/lib/network";
import { canSubmitOtp } from "@/features/booking/otp";

export default function ReservaDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const { user } = useAuth();
  const booking = useBooking(id);
  const isClient = booking.data?.clientId === user?.id;
  const confirmationCode = useConfirmationCode(
    id,
    isClient && booking.data?.confirmationStatus === "pending",
  );
  const confirm = useConfirmCompletion();
  const requestNewOtp = useRequestNewOtp();
  const sign = useSignCompletion();
  const checkout = useCheckoutFlow();
  const [sheet, setSheet] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [checkingConnection, setCheckingConnection] = React.useState(false);
  const [signCheckingConnection, setSignCheckingConnection] = React.useState(false);
  const [signOfflineError, setSignOfflineError] = React.useState(false);
  const [offlineError, setOfflineError] = React.useState(false);
  const [now, setNow] = React.useState(0);
  const b = booking.data;
  React.useEffect(() => {
    if (!b?.confirmationExpiresAt || b.confirmationStatus !== "pending") return;
    const expiresAt = Date.parse(b.confirmationExpiresAt);
    const refresh = () => setNow(Date.now());
    refresh();
    const timer = setTimeout(refresh, Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [b?.confirmationExpiresAt, b?.confirmationStatus]);
  const canSign = b?.status === "completion_requested" && b.confirmationStatus === "confirmed";
  const isProvider = b?.providerId === user?.id;
  // The timestamp is only a UI hint; request-completion remains server-authoritative.
  const otpExpired = b?.confirmationStatus === "expired" ||
    (b?.confirmationStatus === "pending" && b.confirmationExpiresAt != null &&
      now > 0 && Date.parse(b.confirmationExpiresAt) <= now);
  const canProviderConfirm = isProvider && b?.confirmationStatus === "pending" && !otpExpired &&
    (b.status === "in_progress" || b.status === "completion_requested");
  const canRenewOtp = isProvider && b?.status === "in_progress" && otpExpired;
  const canPay = b?.paymentStatus === "not_started" && (b.status === "requested" || b.status === "accepted");

  const onSign = async () => {
    if (!b || !canSign || sign.isPending || signCheckingConnection) return;
    setSignOfflineError(false);
    setSignCheckingConnection(true);
    try {
      if (!(await hasInternetConnection())) {
        setSignOfflineError(true);
        return;
      }
      await sign.mutateAsync({ bookingId: b.id, expectedStatus: b.status });
      setSheet(false);
    } catch {
      // La mutación conserva el error tipado para mostrarlo en el detalle.
    } finally {
      setSignCheckingConnection(false);
    }
  };

  const onProviderConfirm = async () => {
    if (!b || !canSubmitOtp(code, true) || confirm.isPending || checkingConnection) return;
    setOfflineError(false);
    setCheckingConnection(true);
    try {
      if (!(await hasInternetConnection())) {
        setOfflineError(true);
        return;
      }
      try {
        await confirm.mutateAsync({ bookingId: b.id, code });
        setCode("");
      } catch {
        // React Query conserva el error genérico y su código remoto en `confirm.error`.
      }
    } finally {
      setCheckingConnection(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Detalle de la reserva" />

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: space[2], gap: space[3] }}>
        {b ? (
          <BookingDetailBody
            b={b}
            otpExpired={otpExpired}
            signError={sign.isError}
            signOfflineError={signOfflineError}
            confirmationCode={isClient ? confirmationCode.data : undefined}
            confirmationCodeUnavailable={isClient && confirmationCode.isError}
            confirmationCodeLoading={confirmationCode.isFetching}
            onRetryConfirmationCode={() => confirmationCode.refetch()}
          />
        ) : <MissingBooking loading={booking.isPending} />}
      </ScrollView>

      {b && canProviderConfirm ? (
        <ProviderOtpForm
          code={code}
          error={confirm.error}
          offlineError={offlineError}
          locked={confirm.error instanceof CommandError && confirm.error.code === "locked"}
          pending={confirm.isPending || checkingConnection}
          onChange={(value) => {
            setCode(value);
            setOfflineError(false);
            if (confirm.error) confirm.reset();
          }}
          onConfirm={onProviderConfirm}
        />
      ) : b && canRenewOtp ? (
        <Card style={{ gap: space[2] }}>
          <Text variant="title">Código vencido</Text>
          <Text variant="bodySm" tone="muted">
            Solicita un nuevo código al cliente. Sólo se puede renovar cuando el código anterior venció.
          </Text>
          {requestNewOtp.isError ? (
            <VAlert tone="destructive" title="No pudimos solicitar otro código">
              Espera unos minutos o abre un caso de soporte si el problema continúa.
            </VAlert>
          ) : null}
          <Button
            size="lg"
            loading={requestNewOtp.isPending}
            disabled={requestNewOtp.isPending}
            onPress={() => requestNewOtp.mutate(
              { bookingId: b.id },
              { onSuccess: () => { confirm.reset(); setCode(""); } },
            )}
          >
            Solicitar nuevo código
          </Button>
        </Card>
      ) : b && !isProvider && canSign ? (
        <StickyFooter>
          <Button variant="primary" size="lg" onPress={() => setSheet(true)}>
            Firmar conformidad
          </Button>
          <Text variant="caption" tone="muted">
            Al firmar confirmas que el trabajo quedó conforme. El estado del pago se mostrará por separado cuando el backend lo confirme.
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
          providerName={b.providerName}
          pending={sign.isPending || signCheckingConnection}
          error={signOfflineError ? "Necesitas conexión para confirmar la conformidad." : undefined}
          onConfirm={onSign}
          onClose={() => setSheet(false)}
        />
      ) : null}
    </View>
  );
}
