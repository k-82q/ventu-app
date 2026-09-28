/**
 * Alta de dirección del cliente: alias, calle y número, detalle y si
 * queda como predeterminada. Valida con zod antes de guardar; al
 * terminar vuelve a Direcciones, que ya trae la lista refrescada.
 */

import React from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Switch, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Alert as VAlert, Button, Field, Input, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { useToast } from "@/theme/toast";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useAddressForm } from "@/features/account/use-address-form";

export default function DireccionNueva() {
  const c = useTheme();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const form = useAddressForm(() => {
    toast("Dirección guardada");
    router.back();
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScreenHeader title="Nueva dirección" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[4] }}
      >
        <Field label="Calle y número" error={form.errors.line}>
          <Input
            value={form.values.line}
            onChangeText={form.setField("line")}
            placeholder="Av. Providencia 1642"
            autoComplete="street-address"
            textContentType="fullStreetAddress"
            accessibilityLabel="Calle y número"
            error={!!form.errors.line}
          />
        </Field>
        <Field label="Detalle" hint="Depto, block o una referencia para el maestro." error={form.errors.detail}>
          <Input
            value={form.values.detail}
            onChangeText={form.setField("detail")}
            placeholder="Depto 704, torre B"
            accessibilityLabel="Detalle"
            error={!!form.errors.detail}
          />
        </Field>
        <Field label="Alias (opcional)" error={form.errors.label}>
          <Input
            value={form.values.label}
            onChangeText={form.setField("label")}
            placeholder="Casa, Trabajo"
            autoCapitalize="sentences"
            accessibilityLabel="Alias"
            error={!!form.errors.label}
          />
        </Field>
        <DefaultToggle value={form.values.isDefault} onChange={form.setDefault} />
        {form.failed ? (
          <VAlert tone="destructive" title="No pudimos guardar la dirección">
            Revisa tu conexión e inténtalo de nuevo.
          </VAlert>
        ) : null}
        <Button size="lg" loading={form.pending} disabled={form.pending} onPress={form.submit}>
          {form.pending ? "Guardando…" : "Guardar dirección"}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DefaultToggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>Usar como predeterminada</Text>
        <Text variant="caption" tone="muted">Es la que te proponemos al reservar.</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: c.primary, false: c.muted }}
        thumbColor={c.card}
        ios_backgroundColor={c.muted}
        accessibilityLabel="Usar como predeterminada"
      />
    </View>
  );
}
