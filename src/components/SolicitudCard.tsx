/**
 * Tarjeta de una solicitud pendiente. Las acciones se gatean por lo que
 * `booking-permissions` (OBS-97) diga que el backend permite ahora mismo
 * para esa reserva — nunca se asume que aceptar/rechazar siempre está
 * disponible.
 */

import React from "react";
import { Pressable, View } from "react-native";
import { Avatar, Card, Price, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { radius, space } from "@/theme/tokens";
import type { BookingStatus, JobRequest } from "@/api/types";

interface Props {
  request: JobRequest;
  allowedTransitions: BookingStatus[] | undefined;
  permissionsReady: boolean;
  permissionsError: boolean;
  onRetryPermissions: () => void;
  pending: boolean;
  onRespond: (action: "accept" | "reject") => void;
}

export function SolicitudCard({ request: s, allowedTransitions, permissionsReady, permissionsError, onRetryPermissions, pending, onRespond }: Props) {
  const c = useTheme();
  const canReject = permissionsReady && (allowedTransitions?.includes("rejected") ?? false);
  const canAccept = permissionsReady && (allowedTransitions?.includes("accepted") ?? false);

  return (
    <Card style={{ gap: space[2] + 2, padding: space[3] + 2 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space[3] }}>
        <Avatar initials={s.clientInitials} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text variant="title">{s.clientName}</Text>
          <Text variant="bodySm" tone="muted">
            {s.serviceName} · {s.comuna}
          </Text>
          <Text variant="bodySm" tone="muted" style={{ fontVariant: ["tabular-nums"] }}>
            {s.slotLabel}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: 5 }}>
          <Price value={s.amountClp} size={17} />
          {s.isNew && <StatusBadge tone="success">Nueva</StatusBadge>}
        </View>
      </View>
      {permissionsError ? (
        <View style={{ gap: space[1] }}>
          <Text variant="caption" tone="muted">No se pudieron comprobar las acciones disponibles.</Text>
          <Pressable onPress={onRetryPermissions} accessibilityRole="button">
            <Text variant="bodySm" style={{ color: c.primary, fontFamily: "Inter-Bold" }}>Reintentar</Text>
          </Pressable>
        </View>
      ) : !permissionsReady ? (
        <Text variant="caption" tone="muted">Comprobando acciones disponibles…</Text>
      ) : !canAccept && !canReject ? (
        <Text variant="caption" tone="muted">Esta solicitud ya no admite acciones.</Text>
      ) : (
        <View style={{ flexDirection: "row", gap: space[2] }}>
          {canReject && (
            <Pressable
              onPress={() => onRespond("reject")}
              disabled={pending}
              accessibilityRole="button"
              style={{
                flex: 1,
                height: 44,
                borderRadius: radius.control,
                borderWidth: 1,
                borderColor: c.input,
                alignItems: "center",
                justifyContent: "center",
                opacity: pending ? 0.55 : 1,
              }}
            >
              <Text variant="bodySm" style={{ fontFamily: "Inter-Bold" }}>Rechazar</Text>
            </Pressable>
          )}
          {canAccept && (
            <Pressable
              onPress={() => onRespond("accept")}
              disabled={pending}
              accessibilityRole="button"
              style={({ pressed }) => ({
                flex: 2,
                height: 44,
                borderRadius: radius.control,
                backgroundColor: pressed ? c.primaryActive : c.primary,
                alignItems: "center",
                justifyContent: "center",
                opacity: pending ? 0.55 : 1,
              })}
            >
              <Text variant="bodySm" style={{ color: c.primaryForeground, fontFamily: "Inter-Bold" }}>
                Aceptar {s.slotLabel.split(" ")[0].toLowerCase()}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </Card>
  );
}
