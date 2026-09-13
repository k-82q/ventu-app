/**
 * Soporte: casos asociados a una contratación, con mensajes asíncronos.
 * El MVP no incluye chat en tiempo real (00-diseno-aprobado.md).
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";

export default function Soporte() {
  const c = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View
        style={{
          paddingTop: Math.max(insets.top, space[4]) + space[1],
          paddingHorizontal: space[4],
          paddingBottom: space[3],
          backgroundColor: c.card,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
        }}
      >
        <Text variant="headline" accessibilityRole="header">Soporte</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: space[4], gap: space[3] }}>
        <Card style={{ gap: space[1] }}>
          <Text variant="title">No tienes casos abiertos</Text>
          <Text variant="bodySm" tone="muted">
            Si algo sale mal con una visita, abre un caso desde el detalle de la
            reserva: el pago queda congelado hasta resolverlo.
          </Text>
        </Card>
        <Text variant="caption" tone="muted">
          Ante una emergencia real llama al 131, 132 o 133. Ventu no reemplaza
          a los servicios de emergencia.
        </Text>
      </ScrollView>
    </View>
  );
}
