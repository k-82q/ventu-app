/**
 * Indicador de pasos del wizard de reserva: Dirección / Horario / Pago.
 */

import React from "react";
import { View } from "react-native";
import { Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";

export function BookingSteps({ address, slot, payment }: { address: boolean; slot: boolean; payment: boolean }) {
  return (
    <View style={{ flexDirection: "row", gap: space[2] }}>
      <StepMark label="Dirección" done={address} />
      <StepMark label="Horario" done={slot} />
      <StepMark label="Pago" done={payment} />
    </View>
  );
}

function StepMark({ label, done }: { label: string; done: boolean }) {
  const c = useTheme();
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <View style={{ height: 3, borderRadius: 2, backgroundColor: done ? c.primary : c.secondary }} />
      <Text variant="label" style={{ color: done ? c.primarySubtleForeground : c.mutedForeground }}>
        {label}
      </Text>
    </View>
  );
}
