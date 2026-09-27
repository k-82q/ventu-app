/**
 * Marco de las pantallas de acceso: título alineado a la izquierda,
 * contenido desplazable que no queda bajo el teclado, y un pie para el
 * enlace secundario («¿No tienes cuenta?»).
 */

import React from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";

export function AuthFormLayout({
  title,
  subtitle,
  footer,
  children,
}: {
  title: string;
  subtitle: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: Math.max(insets.top, space[4]) + space[6],
          paddingBottom: insets.bottom + space[4],
          paddingHorizontal: space[4],
          gap: space[5],
        }}
      >
        <View style={{ gap: space[1] }}>
          <Text variant="label" tone="primary">Ventu</Text>
          <Text variant="headline" accessibilityRole="header">{title}</Text>
          <Text variant="body" tone="muted">{subtitle}</Text>
        </View>
        <View style={{ gap: space[4] }}>{children}</View>
        {footer ? <View style={{ marginTop: "auto", alignItems: "center" }}>{footer}</View> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
