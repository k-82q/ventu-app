/**
 * Preferencias de notificación. Cada interruptor hace upsert en
 * `notification_prefs` con update optimista; si falla, vuelve atrás y
 * avisa. La bandeja de notificaciones vive aparte, en la campana.
 */

import React from "react";
import { ScrollView, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card, Divider, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useNotificationPrefs, useSetNotificationPref } from "@/features/account/queries";
import { useToast } from "@/theme/toast";

export default function Notificaciones() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const prefs = useNotificationPrefs();
  const setPref = useSetNotificationPref();
  const toast = useToast();

  const toggle = (key: string, enabled: boolean) =>
    setPref.mutate({ key, enabled }, { onError: () => toast("No pudimos guardar tu preferencia") });

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Notificaciones" />

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[3] }}>
        {prefs.isPending ? (
          <Skeleton w="100%" h={280} />
        ) : (
          <Card style={{ padding: 0 }}>
            {prefs.data?.map((p, i) => (
              <React.Fragment key={p.id}>
                {i > 0 && <Divider />}
                <View
                  style={{
                    paddingHorizontal: space[3],
                    paddingVertical: space[3],
                    flexDirection: "row",
                    alignItems: "center",
                    gap: space[3],
                  }}
                >
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>{p.label}</Text>
                    <Text variant="caption" tone="muted">{p.description}</Text>
                  </View>
                  <Switch
                    value={p.enabled}
                    onValueChange={(v) => toggle(p.id, v)}
                    trackColor={{ true: c.primary, false: c.muted }}
                    thumbColor={c.card}
                    ios_backgroundColor={c.muted}
                    accessibilityLabel={p.label}
                  />
                </View>
              </React.Fragment>
            ))}
          </Card>
        )}

        <Text variant="caption" tone="muted">
          Los avisos de estado de tus visitas y de pagos se recomiendan activados: son la forma
          en que sabrás cuándo firmar la conformidad.
        </Text>
      </ScrollView>
    </View>
  );
}
