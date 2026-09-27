/**
 * Cabecera de pantalla de detalle: flecha de volver + título, con un
 * hueco opcional a la derecha y otro debajo (p. ej. pasos de un wizard). Misma silueta que la cabecera de las
 * tabs para que la navegación no salte entre pantallas.
 */

import React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import { Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, space } from "@/theme/tokens";

export function ScreenHeader({
  title,
  subtitle,
  right,
  children,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  /** Contenido bajo la fila del título. */
  children?: React.ReactNode;
}) {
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
        gap: space[3],
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          style={{
            width: layout.touchMin,
            height: layout.touchMin,
            marginLeft: -10,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ArrowLeft size={22} color={c.foreground} strokeWidth={2} />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <Text variant="title" accessibilityRole="header">{title}</Text>
          {subtitle ? <Text variant="caption" tone="muted">{subtitle}</Text> : null}
        </View>
        {right ?? null}
      </View>
      {children}
    </View>
  );
}
