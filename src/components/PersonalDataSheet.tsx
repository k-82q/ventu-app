/**
 * Hoja inferior para editar nombre y móvil. Errores de zod visibles tras
 * el primer intento; mientras guarda no hay doble envío.
 */

import React from "react";
import { View } from "react-native";
import { Alert as VAlert, BottomSheet, Button, Field, Input } from "@/theme/components.native";
import { space } from "@/theme/tokens";
import { personalDataSchema } from "@/features/account/personal-data";
import { useUpdatePersonalData } from "@/features/account/queries";

type Props = { visible: boolean; initial: { fullName: string; phone: string }; onClose: () => void };

export function PersonalDataSheet({ visible, initial, onClose }: Props) {
  const save = useUpdatePersonalData();
  const [values, setValues] = React.useState(initial);
  const [attempted, setAttempted] = React.useState(false);

  const parsed = personalDataSchema.safeParse(values);
  const errorOf = (field: "fullName" | "phone") =>
    attempted && !parsed.success ? parsed.error.issues.find((i) => i.path[0] === field)?.message : undefined;
  const submit = () => {
    setAttempted(true);
    if (save.isPending || !parsed.success) return;
    save.mutate(parsed.data, { onSuccess: onClose });
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Editar datos personales">
      <View style={{ gap: space[3] }}>
        <Field label="Nombre" error={errorOf("fullName")}>
          <Input
            value={values.fullName}
            onChangeText={(fullName) => setValues((v) => ({ ...v, fullName }))}
            autoCapitalize="words"
            autoComplete="name"
            accessibilityLabel="Nombre"
            error={!!errorOf("fullName")}
          />
        </Field>
        <Field label="Móvil (opcional)" error={errorOf("phone")}>
          <Input
            value={values.phone}
            onChangeText={(phone) => setValues((v) => ({ ...v, phone }))}
            placeholder="+56 9 1234 5678"
            keyboardType="phone-pad"
            autoComplete="tel"
            accessibilityLabel="Móvil"
            error={!!errorOf("phone")}
          />
        </Field>
        {save.isError ? (
          <VAlert tone="destructive" title="No pudimos guardar tus datos">
            Revisa tu conexión y vuelve a intentarlo.
          </VAlert>
        ) : null}
        <Button variant="primary" size="lg" loading={save.isPending} disabled={save.isPending} onPress={submit}>
          {save.isPending ? "Guardando…" : "Guardar"}
        </Button>
      </View>
    </BottomSheet>
  );
}
