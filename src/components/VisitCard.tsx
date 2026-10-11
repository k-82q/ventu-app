/**
 * Tarjeta de una visita en la agenda del maestro: datos de la cita y las
 * acciones de terreno (llamar, iniciar ruta, marcar como terminada).
 */

import React from "react";
import { Linking, Pressable, View } from "react-native";
import { Clock, Phone } from "lucide-react-native";
import { Avatar, Card, Divider, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { radius, space } from "@/theme/tokens";
import { useToast } from "@/theme/toast";
import type { MaestroVisit } from "@/api/types";

export function VisitCard({
  visit,
  pending,
  onAdvance,
}: {
  visit: MaestroVisit;
  pending: boolean;
  onAdvance: () => void;
}) {
  const c = useTheme();
  const toast = useToast();
  const enRoute = visit.status === "en_route";

  const onCall = () => {
    if (!visit.clientPhone) {
      toast(`Sin número de contacto para ${visit.clientName}`);
      return;
    }
    Linking.openURL(`tel:${visit.clientPhone}`).catch(() => toast("No pudimos abrir el marcador"));
  };

  return (
    <Card style={{ gap: space[2] + 2, padding: space[3] + 2 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space[3] }}>
        <Avatar initials={visit.clientInitials} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text variant="title">{visit.clientName}</Text>
          <Text variant="bodySm" tone="muted">{visit.serviceName}</Text>
        </View>
        <StatusBadge tone={enRoute ? "success" : "neutral"}>
          {enRoute ? "En ruta" : "Confirmada"}
        </StatusBadge>
      </View>
      <Divider />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Clock size={16} color={c.mutedForeground} strokeWidth={2} />
        <Text variant="bodySm" tone="muted" style={{ fontVariant: ["tabular-nums"] }}>
          {visit.slotLabel}
        </Text>
        <Text variant="bodySm" tone="muted">·</Text>
        <Text variant="bodySm" tone="muted" numberOfLines={1} style={{ flex: 1 }}>
          {visit.address}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: space[2] }}>
        <Pressable
          onPress={onCall}
          accessibilityRole="button"
          accessibilityLabel={`Llamar a ${visit.clientName}`}
          style={{
            flex: 1,
            height: 44,
            borderRadius: radius.control,
            borderWidth: 1,
            borderColor: c.input,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
          }}
        >
          <Phone size={16} color={c.foreground} strokeWidth={2} />
          <Text variant="bodySm" style={{ fontFamily: "Inter-Bold" }}>Llamar</Text>
        </Pressable>
        <Pressable
          onPress={onAdvance}
          disabled={pending}
          accessibilityRole="button"
          style={({ pressed }) => ({
            flex: 1,
            height: 44,
            borderRadius: radius.control,
            backgroundColor: pressed ? c.primaryActive : c.primary,
            alignItems: "center",
            justifyContent: "center",
            opacity: pending ? 0.55 : 1,
          })}
        >
          <Text variant="bodySm" style={{ color: c.primaryForeground, fontFamily: "Inter-Bold" }}>
            {pending ? "Actualizando…" : enRoute ? "Llegué a la visita" : "Iniciar ruta"}
          </Text>
        </Pressable>
      </View>
    </Card>
  );
}
