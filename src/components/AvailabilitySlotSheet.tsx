/**
 * Hoja para agregar una franja de disponibilidad. Hora en texto HH:MM:
 * sin picker nativo en el proyecto, y un input simple basta para una
 * franja semanal fija.
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { Alert as VAlert, BottomSheet, Button, Field, Input } from "@/theme/components.native";
import { space } from "@/theme/tokens";
import { Chip } from "@/components/Chip";
import type { AvailabilitySlotInput } from "@/api/provider-settings-types";

const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function AvailabilitySlotSheet({
  visible,
  pending,
  failed,
  onSubmit,
  onClose,
}: {
  visible: boolean;
  pending: boolean;
  failed: boolean;
  onSubmit: (input: AvailabilitySlotInput) => void;
  onClose: () => void;
}) {
  const [weekday, setWeekday] = React.useState(1);
  const [start, setStart] = React.useState("");
  const [end, setEnd] = React.useState("");
  const [touched, setTouched] = React.useState(false);

  const validRange = TIME_RE.test(start) && TIME_RE.test(end) && start < end;

  const onConfirm = () => {
    setTouched(true);
    if (!validRange || pending) return;
    onSubmit({ weekday, startTime: `${start}:00`, endTime: `${end}:00` });
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Agregar franja">
      <View style={{ gap: space[3] }}>
        <Field label="Día">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }}>
            {WEEKDAYS.map((label, i) => (
              <Chip key={label} label={label} active={weekday === i} onPress={() => setWeekday(i)} />
            ))}
          </ScrollView>
        </Field>
        <View style={{ flexDirection: "row", gap: space[3] }}>
          <View style={{ flex: 1 }}>
            <Field label="Desde" error={touched && !TIME_RE.test(start) ? "Formato HH:MM." : undefined}>
              <Input
                value={start}
                onChangeText={setStart}
                placeholder="09:00"
                keyboardType="numbers-and-punctuation"
                accessibilityLabel="Hora de inicio"
              />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Hasta"
              error={touched && TIME_RE.test(start) && TIME_RE.test(end) && start >= end ? "Debe ser después del inicio." : undefined}
            >
              <Input
                value={end}
                onChangeText={setEnd}
                placeholder="13:00"
                keyboardType="numbers-and-punctuation"
                accessibilityLabel="Hora de término"
              />
            </Field>
          </View>
        </View>
        {failed ? (
          <VAlert tone="destructive" title="No pudimos guardar la franja">
            Revisa tu conexión y vuelve a intentarlo.
          </VAlert>
        ) : null}
        <Button variant="primary" size="lg" loading={pending} disabled={!validRange} onPress={onConfirm}>
          {pending ? "Guardando…" : "Guardar franja"}
        </Button>
      </View>
    </BottomSheet>
  );
}
