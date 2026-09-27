/**
 * Selector de franja horaria: botones en dos columnas, uno activo.
 */

import React from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius } from "@/theme/tokens";

export function SlotPicker({
  slots,
  selectedId,
  onSelect,
}: {
  slots: readonly { id: string; label: string }[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {slots.map((s) => {
        const on = s.id === selectedId;
        return (
          <Pressable
            key={s.id}
            onPress={() => onSelect(s.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={{
              height: layout.touchMin,
              minWidth: "48%",
              flexGrow: 1,
              borderRadius: radius.control,
              borderWidth: 1,
              borderColor: on ? c.primary : c.input,
              backgroundColor: on ? c.primarySubtle : c.card,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              variant="body"
              style={{
                color: on ? c.primarySubtleForeground : c.foreground,
                fontFamily: on ? "Inter-Bold" : "Inter-Regular",
                fontVariant: ["tabular-nums"],
              }}
            >
              {s.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
