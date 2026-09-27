/**
 * Enlace entre login y registro: «¿No tienes cuenta? Crear cuenta».
 */

import React from "react";
import { Pressable } from "react-native";
import { Text } from "@/theme/components.native";
import { layout } from "@/theme/tokens";

export function AuthSwitchLink({ prompt, action, onPress }: { prompt: string; action: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      hitSlop={8}
      style={{ minHeight: layout.touchMin, justifyContent: "center" }}
    >
      <Text variant="bodySm" tone="muted">
        {prompt} <Text variant="bodySm" tone="primary" style={{ fontFamily: "Inter-Bold" }}>{action}</Text>
      </Text>
    </Pressable>
  );
}
