/**
 * Formulario del maestro para confirmar el servicio con el código OTP del
 * cliente. Extraído del detalle de reserva para mantener la pantalla acotada.
 */

import React from "react";
import { View } from "react-native";
import { Alert as VAlert, Button, Card, Field, Input, Text } from "@/theme/components.native";
import { space } from "@/theme/tokens";
import { CommandError } from "@/lib/commands";
import { OTP_OFFLINE_MESSAGE, isValidOtp, normalizeOtp } from "@/features/booking/otp";

export function ProviderOtpForm({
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
