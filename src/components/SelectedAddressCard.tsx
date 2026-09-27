/**
 * Dirección elegida para la visita, marcada como seleccionada.
 */

import React from "react";
import { View } from "react-native";
import { Check } from "lucide-react-native";
import { Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius } from "@/theme/tokens";

export function SelectedAddressCard({ line, detail }: { line: string; detail: string }) {
  const c = useTheme();
  return (
    <View
      style={{
        minHeight: layout.touchMin,
        backgroundColor: c.primarySubtle,
        borderWidth: 1,
        borderColor: c.primary,
        borderRadius: radius.control,
        padding: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
      }}
    >
      <Check size={18} color={c.primarySubtleForeground} strokeWidth={2} />
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>{line}</Text>
        <Text variant="caption" style={{ color: c.primarySubtleForeground }}>{detail}</Text>
      </View>
    </View>
  );
}
