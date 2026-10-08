/**
 * Solicitudes del maestro. Aceptar la agrega a la agenda y confirma la
 * franja al cliente; el nombre del botón dice lo que va a pasar.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Avatar, Card, Price, Skeleton, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { radius, space } from "@/theme/tokens";
import { MaestroHeader } from "@/components/MaestroHeader";
import { useJobRequests, useRespondJobRequest } from "@/features/maestro/queries";

export default function Solicitudes() {
  const c = useTheme();
  const requests = useJobRequests();
  const respond = useRespondJobRequest();
  const count = requests.data?.length ?? 0;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <MaestroHeader
        title="Solicitudes"
        subtitle={count > 0 ? `${count} pendientes · aceptar confirma la franja` : undefined}
      />

      <ScrollView contentContainerStyle={{ padding: space[4], gap: space[2] }}>
        {requests.isPending ? (
          <>
            <Skeleton w="100%" h={130} />
            <Skeleton w="100%" h={130} />
          </>
        ) : count === 0 ? (
          <Card style={{ gap: space[1] }}>
            <Text variant="title">No tienes solicitudes pendientes</Text>
            <Text variant="bodySm" tone="muted">
              Las nuevas solicitudes de clientes aparecerán aquí.
            </Text>
          </Card>
        ) : (
          requests.data?.map((s) => (
            <Card key={s.id} style={{ gap: space[2] + 2, padding: space[3] + 2 }}>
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
              <View style={{ flexDirection: "row", gap: space[2] }}>
                <Pressable
                  onPress={() => respond.mutate({ requestId: s.id, expectedStatus: s.status, action: "reject" })}
                  disabled={respond.isPending}
                  accessibilityRole="button"
                  style={{
                    flex: 1,
                    height: 44,
                    borderRadius: radius.control,
                    borderWidth: 1,
                    borderColor: c.input,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: respond.isPending ? 0.55 : 1,
                  }}
                >
                  <Text variant="bodySm" style={{ fontFamily: "Inter-Bold" }}>Rechazar</Text>
                </Pressable>
                <Pressable
                  onPress={() => respond.mutate({ requestId: s.id, expectedStatus: s.status, action: "accept" })}
                  disabled={respond.isPending}
                  accessibilityRole="button"
                  style={({ pressed }) => ({
                    flex: 2,
                    height: 44,
                    borderRadius: radius.control,
                    backgroundColor: pressed ? c.primaryActive : c.primary,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: respond.isPending ? 0.55 : 1,
                  })}
                >
                  <Text variant="bodySm" style={{ color: c.primaryForeground, fontFamily: "Inter-Bold" }}>
                    Aceptar {s.slotLabel.split(" ")[0].toLowerCase()}
                  </Text>
                </Pressable>
              </View>
            </Card>
          ))
        )}
        <Text variant="caption" tone="muted" style={{ paddingTop: space[1] }}>
          Aceptar una solicitud la agrega a tu agenda y le confirma la franja al cliente.
        </Text>
      </ScrollView>
    </View>
  );
}
