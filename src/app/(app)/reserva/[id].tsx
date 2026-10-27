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
import { Alert as VAlert, Button, Card, Field, Input, SectionHeader, Skeleton, Text } from "@/theme/components.native";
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
import { useBooking, useConfirmCompletion, useRequestNewOtp, useSignCompletion } from "@/features/booking/queries";
import { useCheckoutFlow } from "@/features/booking/use-checkout-flow";
import { useAuth } from "@/providers/AuthProvider";
import { CommandError } from "@/lib/commands";
import { hasInternetConnection } from "@/lib/network";
import { OTP_OFFLINE_MESSAGE, canSubmitOtp, isValidOtp, normalizeOtp } from "@/features/booking/otp";
import {
  BOOKING_STATUS_LABEL,
  CONFIRMATION_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
} from "@/features/booking/constants";

type LoadedBooking = NonNullable<ReturnType<typeof useBooking>["data"]>;

export default function ReservaDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const { user } = useAuth();
  const booking = useBooking(id);
  const confirm = useConfirmCompletion();
  const requestNewOtp = useRequestNewOtp();
  const sign = useSignCompletion();
  const checkout = useCheckoutFlow();
  const [sheet, setSheet] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [checkingConnection, setCheckingConnection] = React.useState(false);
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

  const onSign = () => {
    if (!b || !canSign || sign.isPending) return;
    sign.mutate({ bookingId: b.id, expectedStatus: b.status }, { onSuccess: () => setSheet(false) });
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
        {b ? <BookingDetailBody b={b} otpExpired={otpExpired} signError={sign.isError} /> : <MissingBooking loading={booking.isPending} />}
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
          pending={sign.isPending}
          onConfirm={onSign}
          onClose={() => setSheet(false)}
        />
      ) : null}
    </View>
  );
}

function BookingDetailBody({ b, otpExpired, signError }: { b: LoadedBooking; otpExpired: boolean; signError: boolean }) {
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
      <ConformityAlert b={b} otpExpired={otpExpired} />
      {signError ? (
        <VAlert tone="destructive" title="No pudimos firmar la conformidad">
          Revisa tu conexión y vuelve a intentarlo. No se liberó ningún pago.
        </VAlert>
      ) : null}
      {b.confirmationStatus !== "confirmed" ? <SupportCaseButton bookingId={b.id} /> : null}
    </>
  );
}

function ProviderOtpForm({
  code,
  error,
  offlineError,
  locked,
  pending,
  onChange,
  onConfirm,
}: {
  code: string;
  error: Error | null;
  offlineError: boolean;
  locked: boolean;
  pending: boolean;
  onChange: (value: string) => void;
  onConfirm: () => void;
}) {
  const commandError = error instanceof CommandError ? error : undefined;
  const errorMessage = commandError?.code === "invalid_code"
    ? "El código no es válido o ya venció. Intenta de nuevo."
    : error && !locked
      ? "No pudimos confirmar el código. Revisa tu conexión e inténtalo nuevamente."
      : undefined;

  return (
    <Card style={{ gap: space[3] }}>
      <View style={{ gap: space[1] }}>
        <Text variant="title">Confirmar servicio</Text>
        <Text variant="bodySm" tone="muted">
          Ingresa el código de seis dígitos que recibió el cliente. La confirmación requiere conexión.
        </Text>
      </View>
      <Field
        label="Código de confirmación"
        hint="Puedes pegarlo o usar el autollenado del teléfono."
        error={errorMessage}
      >
        <Input
          value={code}
          onChangeText={(value) => onChange(normalizeOtp(value))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={6}
          inputMode="numeric"
          placeholder="000000"
          accessibilityLabel="Código de confirmación de seis dígitos"
        />
      </Field>
      {offlineError ? <VAlert tone="warning" title="Sin conexión">{OTP_OFFLINE_MESSAGE}</VAlert> : null}
      {locked ? (
        <VAlert tone="destructive" title="Código bloqueado">
          Se alcanzó el límite de intentos. Abre un caso de soporte para continuar.
        </VAlert>
      ) : null}
      <Button size="lg" loading={pending} disabled={!isValidOtp(code) || locked} onPress={onConfirm}>
        Confirmar servicio
      </Button>
    </Card>
  );
}

function ConformityAlert({ b, otpExpired }: { b: LoadedBooking; otpExpired: boolean }) {
  if (b.status === "completed") {
    return (
      <VAlert tone="success" title="Conformidad firmada">
        {`Liberamos el pago a ${b.providerName.split(" ")[0]}. Te enviamos la boleta al correo.`}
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
      <VAlert tone="warning" title="Confirmación OTP pendiente">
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
      <VAlert tone="warning" title="OTP confirmado: falta tu conformidad">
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
