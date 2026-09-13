/**
 * Preferencias de notificación. Los interruptores son estado local
 * de la demo; con el backend real cada cambio hará PATCH del perfil
 * de avisos. La bandeja de notificaciones vive aparte, en la campana.
 */

import React from "react";
import { ScrollView, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card, Divider, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useNotificationPrefs } from "@/features/account/queries";

export default function Notificaciones() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const prefs = useNotificationPrefs();

  /* Estado local sembrado desde la query: en la demo no se persiste. */
  const [enabled, setEnabled] = React.useState<Record<string, boolean>>({});
  React.useEffect(() => {
    if (prefs.data) {
      setEnabled((prev) =>
        Object.keys(prev).length ? prev : Object.fromEntries(prefs.data.map((p) => [p.id, p.enabled])),
      );
    }
  }, [prefs.data]);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Notificaciones" />

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[3] }}>
        {prefs.isPending ? (
          <Skeleton w="100%" h={280} />
        ) : (
          <Card style={{ padding: 0 }}>
            {prefs.data?.map((p, i) => {
              const on = enabled[p.id] ?? p.enabled;
              return (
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
                      value={on}
                      onValueChange={(v) => setEnabled((prev) => ({ ...prev, [p.id]: v }))}
                      trackColor={{ true: c.primary, false: c.muted }}
                      thumbColor={c.card}
                      ios_backgroundColor={c.muted}
                      accessibilityLabel={p.label}
                    />
                  </View>
                </React.Fragment>
              );
            })}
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
