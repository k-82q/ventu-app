/**
 * Resumen del maestro en flujos de reserva: avatar, nombre, una línea
 * de contexto y una acción de texto a la derecha («Cambiar», «Ver perfil»).
 */

import React from "react";
import { Pressable, View } from "react-native";
import { Avatar, Card, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";

export function ProviderSummaryCard({
  initials,
  name,
  subtitle,
  actionLabel,
  onAction,
}: {
  initials: string;
  name: string;
  subtitle: string;
  actionLabel: string;
  onAction: () => void;
}) {
  const c = useTheme();
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", gap: space[2] + 2, padding: space[3] }}>
      <Avatar initials={initials} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="title">{name}</Text>
        <Text variant="bodySm" tone="muted">{subtitle}</Text>
      </View>
      <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
        <Text variant="bodySm" style={{ color: c.primarySubtleForeground, fontFamily: "Inter-Bold" }}>
          {actionLabel}
        </Text>
      </Pressable>
    </Card>
  );
}
