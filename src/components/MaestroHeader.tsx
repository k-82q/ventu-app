/** Cabecera compartida del modo maestro: título, subtítulo y campana. */

import React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Bell } from "lucide-react-native";
import { Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";

export function MaestroHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const c = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        paddingTop: Math.max(insets.top, space[4]) + space[1],
        paddingHorizontal: space[4],
        paddingBottom: space[3],
        backgroundColor: c.card,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: space[3],
      }}
    >
      <View style={{ gap: 1, minWidth: 0, flex: 1 }}>
        <Text variant="title" style={{ fontSize: 20 }} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text variant="caption" tone="muted">{subtitle}</Text> : null}
      </View>
      <Pressable
        onPress={() => router.push("/notificaciones")}
        accessibilityRole="button"
        accessibilityLabel="Notificaciones"
        style={{
          width: layout.touchMin,
          height: layout.touchMin,
          borderWidth: 1,
          borderColor: c.border,
          borderRadius: radius.control,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: c.card,
        }}
      >
        <Bell size={20} color={c.foreground} strokeWidth={2} />
      </Pressable>
    </View>
  );
}
