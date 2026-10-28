/**
 * Fila de maestro en resultados. Layout H1 aprobado: filas comparables.
 * Presupuesto de etiquetas (DESIGN-RULES §1): una credencial rectangular
 * (SEC) + una insignia pill de estado (disponibilidad). Nada más.
 */

import React from "react";
import { Pressable, View } from "react-native";
import { Avatar, Credential, Price, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import type { Provider } from "@/api/types";

export function ProviderRow({ provider, onPress }: { provider: Provider; onPress: () => void }) {
  const c = useTheme();
  const state = provider.availabilityState ?? "available";
  const statusLabel = state === "loading"
    ? "Consultando"
    : state === "error"
      ? "No consultable"
      : state === "empty"
        ? "Sin horarios"
        : provider.nextSlot.today ? "Hoy" : "Próximo";
  const statusTone = state === "error" ? "warning" : state === "available" && provider.nextSlot.today ? "success" : "neutral";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${provider.name}, ${provider.trade}, ${provider.comuna}, calificación ${provider.rating}, visita desde $${provider.visitPriceClp.toLocaleString("es-CL")}`}
      style={({ pressed }) => ({
        flexDirection: "row",
        gap: space[3],
        alignItems: "flex-start",
        paddingVertical: 14,
        paddingHorizontal: space[4],
        borderBottomWidth: 1,
        borderBottomColor: c.border,
        backgroundColor: pressed ? c.muted : c.card,
      })}
    >
      <Avatar initials={provider.initials} size={52} />

      <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
        <Text variant="title">{provider.name}</Text>
        <Text variant="bodySm" tone="muted">
          {provider.trade} · {provider.comuna} ·{" "}
          {provider.rating.toLocaleString("es-CL", { minimumFractionDigits: 1 })} ({provider.reviewCount})
        </Text>
        {provider.credential ? <Credential>{provider.credential}</Credential> : null}
      </View>

      <View style={{ alignItems: "flex-end", gap: 5 }}>
        <Price value={provider.visitPriceClp} />
        <Text variant="caption" tone="muted" style={{ fontVariant: ["tabular-nums"] }}>
          {provider.nextSlot.label}
        </Text>
        <StatusBadge tone={statusTone}>
          {statusLabel}
        </StatusBadge>
      </View>
    </Pressable>
  );
}
