/**
 * Seguridad: cambio de contraseña con un código enviado al correo
 * (reauthenticate) en vez de la contraseña actual. Al terminar se
 * cierran las sesiones de los demás dispositivos.
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Alert as VAlert, Button, Field, Input, SectionHeader, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { useToast } from "@/theme/toast";
import { space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useChangePassword, useRequestPasswordCode, useUserProfile } from "@/features/account/queries";
import { AUTH_FLOW, authErrorCopy } from "@/features/auth/messages";
import { changePasswordSchema, type ChangePasswordValues } from "@/features/auth/schemas";

export default function Seguridad() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const email = useUserProfile().data?.email;
  const request = useRequestPasswordCode();
  const [sent, setSent] = React.useState(false);
  const send = () => request.mutate(undefined, { onSuccess: () => setSent(true) });

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Seguridad" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[3] }}
      >
        <SectionHeader title="Cambiar contraseña" />
        <Text variant="bodySm" tone="muted">
          {`Para confirmar que eres tú, te enviaremos un código a ${email ?? "tu correo"}.`}
        </Text>
        {request.isError ? <ErrorAlert error={request.error} /> : null}
        {sent ? (
          <ChangePasswordForm onResend={send} resending={request.isPending} />
        ) : (
          <Button loading={request.isPending} onPress={send}>Enviar código</Button>
        )}
        <Text variant="caption" tone="muted">Al cambiarla cerraremos tu sesión en los demás dispositivos.</Text>
      </ScrollView>
    </View>
  );
}

function ChangePasswordForm({ onResend, resending }: { onResend: () => void; resending: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const change = useChangePassword();
  const [values, setValues] = React.useState<ChangePasswordValues>({ code: "", password: "", confirm: "" });
  const [touched, setTouched] = React.useState(false);
  const parsed = changePasswordSchema.safeParse(values);
  const errors: Partial<Record<keyof ChangePasswordValues, string>> =
    touched && !parsed.success ? Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message])) : {};
  const set = (key: keyof ChangePasswordValues) => (text: string) => setValues((v) => ({ ...v, [key]: text }));

  const onSubmit = () => {
    setTouched(true);
    if (!parsed.success) return;
    change.mutate(parsed.data, {
      onSuccess: ({ otherSessionsClosed }) => {
        toast(otherSessionsClosed
          ? "Contraseña actualizada. Cerramos tus otras sesiones."
          : "Contraseña actualizada. Cierra sesión a mano en tus otros dispositivos.");
        router.back();
      },
    });
  };

  return (
    <View style={{ gap: space[3] }}>
      <Field label="Código" hint="Lo enviamos a tu correo." error={errors.code}>
        <Input value={values.code} onChangeText={set("code")} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" textContentType="oneTimeCode" accessibilityLabel="Código del correo" error={!!errors.code} />
      </Field>
      <Field label="Nueva contraseña" hint="Al menos 6 caracteres." error={errors.password}>
        <Input value={values.password} onChangeText={set("password")} secureTextEntry autoComplete="new-password" textContentType="newPassword" accessibilityLabel="Nueva contraseña" error={!!errors.password} />
      </Field>
      <Field label="Repite la contraseña" error={errors.confirm}>
        <Input value={values.confirm} onChangeText={set("confirm")} secureTextEntry autoComplete="new-password" textContentType="newPassword" accessibilityLabel="Repite la contraseña" error={!!errors.confirm} />
      </Field>
      {change.isError ? <ErrorAlert error={change.error} /> : null}
      <Button loading={change.isPending} onPress={onSubmit}>Cambiar contraseña</Button>
      <Button variant="ghost" loading={resending} onPress={onResend}>Reenviar código</Button>
    </View>
  );
}

function ErrorAlert({ error }: { error: unknown }) {
  const copy = authErrorCopy(error, AUTH_FLOW.Login);
  return <VAlert tone="destructive" title={copy.title}>{copy.body}</VAlert>;
}
