/**
 * CTA de reserva: crea la reserva. El pago tiene un flujo separado.
 */

import React from "react";
import { Pressable } from "react-native";
import { CalendarCheck } from "lucide-react-native";
import { Text } from "@/theme/components.native";
import { elevation, useTheme } from "@/theme/theme.native";
import { radius, space } from "@/theme/tokens";

export function PayButton({
  ready,
  pending,
  onPress,
}: {
  ready: boolean;
  pending: boolean;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={pending}
      accessibilityRole="button"
      accessibilityState={{ disabled: !ready, busy: pending }}
      style={({ pressed }) => [
        {
          height: 52,
          borderRadius: radius.control,
          backgroundColor: pressed ? c.primaryActive : c.primary,
          opacity: ready ? 1 : 0.55,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: space[2],
        },
        pressed && elevation.floating,
      ]}
    >
      <CalendarCheck size={18} color={c.primaryForeground} strokeWidth={2} />
      <Text
        variant="body"
        style={{ color: c.primaryForeground, fontFamily: "Inter-Bold", fontVariant: ["tabular-nums"] }}
      >
        {pending ? "Creando reserva…" : "Confirmar reserva"}
      </Text>
    </Pressable>
  );
}
