/**
 * Botón secundario «¿Algo salió mal? Abrir un caso» → Soporte.
 */

import React from "react";
import { Pressable } from "react-native";
import { useRouter } from "expo-router";
import { LifeBuoy } from "lucide-react-native";
import { Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";

export function SupportCaseButton({ bookingId }: { bookingId: string }) {
  const c = useTheme();
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/soporte", params: { bookingId } })}
      accessibilityRole="button"
      style={({ pressed }) => ({
        minHeight: layout.touchMin,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: c.input,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: space[2],
        paddingHorizontal: space[3],
        backgroundColor: pressed ? c.muted : "transparent",
      })}
    >
      <LifeBuoy size={18} color={c.foreground} strokeWidth={2} />
      <Text variant="bodySm" style={{ fontFamily: "Inter-Bold" }}>
        ¿Algo salió mal? Abrir un caso
      </Text>
    </Pressable>
  );
}
