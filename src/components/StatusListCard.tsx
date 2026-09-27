/**
 * Tarjeta con filas «etiqueta → insignia de estado», separadas por
 * divisores. Recibe las etiquetas ya resueltas: no conoce el dominio.
 */

import React from "react";
import { View } from "react-native";
import { Card, Divider, StatusBadge, Text } from "@/theme/components.native";
import { layout, space } from "@/theme/tokens";

type Tone = "success" | "warning" | "destructive" | "neutral";

export function StatusListCard({ rows }: { rows: readonly { label: string; text: string; tone: Tone }[] }) {
  return (
    <Card style={{ padding: 0 }}>
      {rows.map((row, i) => (
        <React.Fragment key={row.label}>
          {i > 0 && <Divider />}
          <View
            style={{
              minHeight: layout.touchMin,
              paddingHorizontal: space[3],
              paddingVertical: space[2],
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: space[3],
            }}
          >
            <Text variant="body">{row.label}</Text>
            <StatusBadge tone={row.tone}>{row.text}</StatusBadge>
          </View>
        </React.Fragment>
      ))}
    </Card>
  );
}
