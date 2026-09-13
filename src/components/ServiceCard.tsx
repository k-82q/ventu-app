/**
 * Tarjeta de servicio del catálogo. DESIGN-RULES §1: cero insignias
 * aquí — garantía y conteo van como texto al pie.
 * Misma tarjeta en carrusel (móvil) o cuadrícula (web).
 */

import React from "react";
import { View } from "react-native";
import { ShieldCheck, Wrench, Zap } from "lucide-react-native";
import { Card, Price, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { radius, space } from "@/theme/tokens";
import type { Service } from "@/api/types";

const ICONS = { wrench: Wrench, zap: Zap } as const;

export function ServiceCard({
  service,
  icon,
  onPress,
}: {
  service: Service;
  icon: keyof typeof ICONS;
  onPress?: () => void;
}) {
  const c = useTheme();
  const Icon = ICONS[icon] ?? Wrench;

  return (
    <Card onPress={onPress} style={{ width: 236, gap: space[3], padding: space[3] }}>
      {/* Oficio (izq.) y garantía (der.): dos hechos en dos lugares,
          no una cadena con punto medio. */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: radius.control,
            backgroundColor: c.secondary,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon size={18} color={c.foreground} strokeWidth={2} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <ShieldCheck size={13} color={c.mutedForeground} strokeWidth={2.5} />
          <Text variant="caption" tone="muted">Garantía {service.warrantyMonths} meses</Text>
        </View>
      </View>

      <Text variant="title" numberOfLines={2}>
        {service.title}
      </Text>

      {/* Precio como ancla, prueba social debajo y en voz baja. */}
      <View style={{ gap: 2, marginTop: "auto" }}>
        <Price value={service.priceClp} />
        <Text variant="caption" tone="muted" style={{ fontVariant: ["tabular-nums"] }}>
          {service.completedCount} servicios realizados
        </Text>
      </View>
    </Card>
  );
}
