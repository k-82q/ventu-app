/**
 * Próxima visita — el héroe de la portada: es lo único vivo y sensible
 * al tiempo. Marco verde y ETA con protagonismo cuando el maestro va en
 * ruta; el resto queda callado.
 */

import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronRight, Clock } from "lucide-react-native";
import { Avatar, Card, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import type { Booking } from "@/api/types";

export function NextVisitCard({ next }: { next: Booking }) {
  const c = useTheme();
  const router = useRouter();
  const enRuta = next.status === "in_progress";
  return (
    <Card
      onPress={() => router.push({ pathname: "/reserva/[id]", params: { id: next.id } })}
      style={{ padding: 0, overflow: "hidden", borderColor: enRuta ? c.primary : c.border }}
    >
      <View style={{ padding: space[4], flexDirection: "row", alignItems: "center", gap: space[3] }}>
        <Avatar initials={next.providerInitials} size={52} />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text variant="title">{next.providerName}</Text>
          <Text variant="bodySm" tone="muted">{next.trade}</Text>
        </View>
        <StatusBadge tone={enRuta ? "success" : "neutral"}>
          {enRuta ? "En ruta" : "Confirmada"}
        </StatusBadge>
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: space[2],
          paddingHorizontal: space[4],
          paddingVertical: space[3],
          backgroundColor: enRuta ? c.primarySubtle : c.muted,
        }}
      >
        <Clock
          size={16}
          color={enRuta ? c.primarySubtleForeground : c.mutedForeground}
          strokeWidth={2.5}
        />
        <Text
          variant="bodySm"
          style={{
            flex: 1,
            fontFamily: "Inter-Bold",
            color: enRuta ? c.primarySubtleForeground : c.foreground,
          }}
          numberOfLines={1}
        >
          {next.etaNote ?? next.slotLabel}
        </Text>
        <ChevronRight
          size={18}
          color={enRuta ? c.primarySubtleForeground : c.mutedForeground}
          strokeWidth={2}
        />
      </View>
    </Card>
  );
}
