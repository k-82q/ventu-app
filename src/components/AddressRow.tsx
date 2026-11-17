/**
 * Fila de una dirección guardada: marcar predeterminada o eliminar.
 */

import React from "react";
import { Pressable, View } from "react-native";
import { MapPin, Trash2 } from "lucide-react-native";
import { Card, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import type { Address } from "@/api/types";

export function AddressRow({
  address,
  onSetDefault,
  onDelete,
  busy,
}: {
  address: Address;
  onSetDefault: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const c = useTheme();
  return (
    <Card style={{ flexDirection: "row", alignItems: "flex-start", gap: space[3], padding: space[3] }}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: radius.card,
          backgroundColor: c.primarySubtle,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MapPin size={20} color={c.primarySubtleForeground} strokeWidth={2} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
          <Text variant="title" style={{ fontSize: 15 }}>{address.label ?? "Dirección"}</Text>
          {address.isDefault ? <StatusBadge tone="success">Predeterminada</StatusBadge> : null}
        </View>
        <Text variant="bodySm">{address.line}</Text>
        <Text variant="caption" tone="muted">{address.detail}</Text>
        {!address.isDefault ? (
          <Pressable onPress={onSetDefault} disabled={busy} accessibilityRole="button" hitSlop={6}>
            <Text variant="caption" style={{ color: c.primary, fontFamily: "Inter-Bold" }}>
              Hacer predeterminada
            </Text>
          </Pressable>
        ) : null}
      </View>
      <Pressable
        onPress={onDelete}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={`Eliminar ${address.label ?? "dirección"}`}
        style={{ padding: (layout.touchMin - 18) / 2, margin: -(layout.touchMin - 18) / 2 }}
      >
        <Trash2 size={18} color={c.destructive} strokeWidth={2} />
      </Pressable>
    </Card>
  );
}
