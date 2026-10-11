/**
 * Chip de selección reusable: filtros, categorías, días de la semana.
 */

import React from "react";
import { Pressable } from "react-native";
import { Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { radius, space } from "@/theme/tokens";

export function Chip({
  label,
  active,
  onPress,
  icon,
  bold,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: React.ReactNode;
  bold?: boolean;
}) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={3}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={{
        height: 38,
        paddingHorizontal: space[3],
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: active ? c.primary : bold ? c.input : c.border,
        backgroundColor: active ? c.primarySubtle : "transparent",
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
      }}
    >
      {icon}
      <Text
        variant="bodySm"
        style={{
          color: active ? c.primarySubtleForeground : c.foreground,
          fontFamily: active || bold ? "Inter-Bold" : "Inter-Regular",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
