/**
 * Hoja inferior para agregar una dirección. Solo calle/número son
 * obligatorios; la comuna no se pide aquí porque la lista de
 * direcciones tampoco la muestra (se asocia al reservar).
 */

import React from "react";
import { View, Switch } from "react-native";
import { Alert as VAlert, BottomSheet, Button, Field, Input, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { useAddressForm } from "@/features/catalog/use-address-form";

export function AddAddressSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const c = useTheme();
  const form = useAddressForm(onClose);

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Agregar dirección">
      <View style={{ gap: space[3] }}>
        <Field label="Calle y número" error={form.errors.line}>
          <Input
            value={form.values.line}
            onChangeText={form.setField("line")}
            placeholder="Av. Providencia 1234"
            autoCapitalize="words"
            accessibilityLabel="Calle y número"
            error={!!form.errors.line}
          />
        </Field>
        <Field label="Detalle (opcional)" hint="Depto, torre, referencia de acceso." error={form.errors.detail}>
          <Input
            value={form.values.detail}
            onChangeText={form.setField("detail")}
            placeholder="Depto 502, torre B"
            accessibilityLabel="Detalle de la dirección"
            error={!!form.errors.detail}
          />
        </Field>
        <Field label="Alias (opcional)" hint="Para reconocerla rápido: Casa, Trabajo." error={form.errors.label}>
          <Input
            value={form.values.label}
            onChangeText={form.setField("label")}
            placeholder="Casa"
            autoCapitalize="words"
            accessibilityLabel="Alias de la dirección"
            error={!!form.errors.label}
          />
        </Field>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>Usar como predeterminada</Text>
            <Text variant="caption" tone="muted">Es la que te proponemos al reservar.</Text>
          </View>
          <Switch
            value={form.values.isDefault}
            onValueChange={form.setDefault}
            trackColor={{ true: c.primary, false: c.muted }}
            thumbColor={c.card}
            ios_backgroundColor={c.muted}
            accessibilityLabel="Usar como predeterminada"
          />
        </View>
        {form.failed ? (
          <VAlert tone="destructive" title="No pudimos guardar la dirección">
            Revisa tu conexión y vuelve a intentarlo.
          </VAlert>
        ) : null}
        <Button variant="primary" size="lg" loading={form.pending} disabled={form.pending} onPress={form.submit}>
          {form.pending ? "Guardando…" : "Guardar dirección"}
        </Button>
      </View>
    </BottomSheet>
  );
}
