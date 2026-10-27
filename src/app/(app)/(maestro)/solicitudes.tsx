/**
 * Solicitudes del maestro. Aceptar la agrega a la agenda y confirma la
 * franja al cliente; el nombre del botón dice lo que va a pasar.
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { Card, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { MaestroHeader } from "@/components/MaestroHeader";
import { SolicitudCard } from "@/components/SolicitudCard";
import { useToast } from "@/theme/toast";
import { useBookingPermissions, useJobRequests, useRespondJobRequest } from "@/features/maestro/queries";

export default function Solicitudes() {
  const c = useTheme();
  const toast = useToast();
  const requests = useJobRequests();
  const permissions = useBookingPermissions(requests.data?.map((r) => r.id) ?? []);
  const respond = useRespondJobRequest();
  const count = requests.data?.length ?? 0;

  const permsById = new Map(permissions.data?.map((p) => [p.bookingId, p.allowedTransitions]));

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
            <SolicitudCard
              key={s.id}
              request={s}
              allowedTransitions={permsById.get(s.id)}
              permissionsReady={!permissions.isPending && !permissions.isError}
              permissionsError={permissions.isError}
              onRetryPermissions={() => { void permissions.refetch(); }}
              pending={respond.isPending && respond.variables?.requestId === s.id}
              onRespond={(action) =>
                respond.mutate(
                  { requestId: s.id, expectedStatus: s.status, action },
                  { onError: (e) => toast(e instanceof Error ? e.message : "No pudimos actualizar la solicitud") },
                )
              }
            />
          ))
        )}
        <Text variant="caption" tone="muted" style={{ paddingTop: space[1] }}>
          Aceptar una solicitud la agrega a tu agenda y le confirma la franja al cliente.
        </Text>
      </ScrollView>
    </View>
  );
}
