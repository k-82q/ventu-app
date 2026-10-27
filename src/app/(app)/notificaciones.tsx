/**
 * Bandeja de notificaciones — se abre desde la campana de Explorar.
 * Cada aviso enlaza a la reserva o pantalla que lo originó cuando
 * corresponde. Distinta de las PREFERENCIAS de notificación, que
 * viven en Perfil → Notificaciones.
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Bell, CalendarClock, CreditCard, Info } from "lucide-react-native";
import { Button, Card, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { radius, space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useMarkNotificationRead, useNotifications } from "@/features/account/queries";
import type { AppNotification } from "@/api/types";
import { notificationDestination } from "@/features/account/notification-navigation";

const ICON = {
  booking: CalendarClock,
  payment: CreditCard,
  system: Info,
} as const;

export default function NotificacionesFeed() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const feed = useNotifications();
  const markRead = useMarkNotificationRead();
  const unread = feed.data?.filter((n) => n.unread).length ?? 0;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader
        title="Notificaciones"
        subtitle={unread ? `${unread} sin leer` : undefined}
      />

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[3] }}>
        {feed.isPending ? (
          <>
            <Skeleton w="100%" h={78} />
            <Skeleton w="100%" h={78} />
            <Skeleton w="100%" h={78} />
          </>
        ) : feed.isError ? (
          <Card style={{ gap: space[2] }}>
            <Text variant="title">No pudimos cargar las notificaciones</Text>
            <Text variant="bodySm" tone="muted">Revisa tu conexión e inténtalo nuevamente.</Text>
            <Button size="sm" variant="outline" onPress={() => feed.refetch()}>Reintentar</Button>
          </Card>
        ) : feed.data?.length ? (
          feed.data.map((n) => (
            <NotificationCard
              key={n.id}
              n={n}
              onPress={notificationDestination(n.deeplink)
                ? () => {
                  const destination = notificationDestination(n.deeplink);
                  if (!destination) return;
                  if (n.unread) markRead.mutate(n.id);
                  router.push(destination as Href);
                }
                : undefined}
            />
          ))
        ) : (
          <Card style={{ gap: space[1] }}>
            <Text variant="title">Sin novedades</Text>
            <Text variant="bodySm" tone="muted">
              Aquí verás el estado de tus visitas, pagos y recordatorios.
            </Text>
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

function NotificationCard({ n, onPress }: { n: AppNotification; onPress?: () => void }) {
  const c = useTheme();
  const Icon = ICON[n.kind] ?? Bell;

  return (
    <Card onPress={onPress} style={{ flexDirection: "row", alignItems: "flex-start", gap: space[3], padding: space[3] }}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: radius.card,
          backgroundColor: n.unread ? c.primarySubtle : c.secondary,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={20} color={n.unread ? c.primarySubtleForeground : c.mutedForeground} strokeWidth={2} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
          <Text variant="body" style={{ flex: 1, fontFamily: "Inter-Bold" }} numberOfLines={2}>
            {n.title}
          </Text>
          {n.unread ? (
            <View style={{ width: 8, height: 8, borderRadius: radius.pill, backgroundColor: c.primary }} />
          ) : null}
        </View>
        <Text variant="bodySm" tone="muted">{n.body}</Text>
        <Text variant="caption" tone="muted">{n.dateLabel}</Text>
      </View>
    </Card>
  );
}
