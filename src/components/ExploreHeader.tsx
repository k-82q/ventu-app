/**
 * Cabecera de Explorar: saludo, comuna (con cambio pendiente), campana
 * de notificaciones con punto de no-leído, y la entrada a búsqueda.
 */

import React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Bell, ChevronDown, MapPin, Search } from "lucide-react-native";
import { Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { useToast } from "@/theme/toast";
import { layout, radius, space } from "@/theme/tokens";
import { ComunaPickerSheet } from "@/components/ComunaPickerSheet";
import { useUpdateDefaultComuna } from "@/features/account/queries";
import type { Comuna } from "@/api/types";

export function ExploreHeader({
  firstName,
  comuna,
  unread,
}: {
  firstName: string | undefined;
  comuna: string | undefined;
  unread: boolean;
}) {
  const c = useTheme();
  const toast = useToast();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = React.useState(false);
  const updateComuna = useUpdateDefaultComuna();

  const onSelect = (cm: Comuna) => {
    updateComuna.mutate(cm.id, {
      onSuccess: () => setSheet(false),
      onError: (e) => toast(e instanceof Error ? e.message : "No pudimos cambiar la comuna"),
    });
  };

  return (
    <View
      style={{
        paddingTop: Math.max(insets.top, space[4]) + space[2],
        paddingHorizontal: space[4],
        paddingBottom: space[4],
        backgroundColor: c.card,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
        gap: space[3],
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: space[3] }}>
        <View style={{ gap: 3, flex: 1, minWidth: 0 }}>
          <Text variant="bodySm" tone="muted">
            {firstName ? `Hola, ${firstName}` : "Hola"}
          </Text>
          <Pressable
            onPress={() => setSheet(true)}
            accessibilityRole="button"
            accessibilityLabel={`Cambiar comuna, actual ${comuna ?? "sin definir"}`}
            style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: layout.touchMin, marginVertical: (30 - layout.touchMin) / 2 }}
          >
            <MapPin size={20} color={c.primary} strokeWidth={2.5} />
            <Text variant="headline" style={{ fontSize: 24 }}>{comuna ?? "Elige tu comuna"}</Text>
            <ChevronDown size={18} color={c.mutedForeground} strokeWidth={2} />
          </Pressable>
        </View>
        <NotificationBell unread={unread} />
      </View>

      <Pressable
        onPress={() => router.push("/buscar")}
        accessibilityRole="button"
        accessibilityLabel="Buscar servicios"
        style={{
          height: layout.touchMin,
          borderWidth: 1,
          borderColor: c.input,
          borderRadius: radius.control,
          backgroundColor: c.card,
          flexDirection: "row",
          alignItems: "center",
          gap: space[2],
          paddingHorizontal: space[3],
        }}
      >
        <Search size={18} color={c.mutedForeground} strokeWidth={2} />
        <Text variant="body" tone="muted">Buscar gasfitería, SEC, cerrajería</Text>
      </Pressable>

      <ComunaPickerSheet
        visible={sheet}
        current={comuna}
        pending={updateComuna.isPending}
        failed={updateComuna.isError}
        onSelect={onSelect}
        onClose={() => setSheet(false)}
      />
    </View>
  );
}

/** Campana con punto de no-leído; abre la bandeja de notificaciones. */
function NotificationBell({ unread }: { unread: boolean }) {
  const c = useTheme();
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push("/notificaciones")}
      accessibilityRole="button"
      accessibilityLabel={unread ? "Notificaciones, tienes avisos sin leer" : "Notificaciones"}
      style={{
        width: layout.touchMin,
        height: layout.touchMin,
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: radius.control,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: c.card,
      }}
    >
      <Bell size={20} color={c.foreground} strokeWidth={2} />
      {unread ? (
        <View
          style={{
            position: "absolute",
            top: 9,
            right: 9,
            width: 9,
            height: 9,
            borderRadius: radius.pill,
            backgroundColor: c.primary,
            borderWidth: 1.5,
            borderColor: c.card,
          }}
        />
      ) : null}
    </Pressable>
  );
}
