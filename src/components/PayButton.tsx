/**
 * CTA de pago: dice exactamente lo que hará (DESIGN-RULES §8),
 * p. ej. «Confirmar y pagar $32.000». Se ve atenuado mientras el
 * formulario no está listo, pero sigue pulsable para mostrar errores.
 */

import React from "react";
import { Pressable } from "react-native";
import { CreditCard } from "lucide-react-native";
import { Text } from "@/theme/components.native";
import { elevation, useTheme } from "@/theme/theme.native";
import { radius, space } from "@/theme/tokens";

export function PayButton({
  amountClp,
  ready,
  pending,
  onPress,
}: {
  amountClp: number;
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
      <CreditCard size={18} color={c.primaryForeground} strokeWidth={2} />
      <Text
        variant="body"
        style={{ color: c.primaryForeground, fontFamily: "Inter-Bold", fontVariant: ["tabular-nums"] }}
      >
        {pending ? "Procesando…" : `Confirmar y pagar $${amountClp.toLocaleString("es-CL")}`}
      </Text>
    </Pressable>
  );
}
