/**
 * Direcciones guardadas del cliente. Una queda marcada como
 * predeterminada: es la que propone el embudo de reserva.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, MapPin, Plus } from "lucide-react-native";
import { Card, Skeleton, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { AddAddressSheet } from "@/components/AddAddressSheet";
import { useAddresses } from "@/features/catalog/queries";

export default function Direcciones() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const addresses = useAddresses();
  const [sheet, setSheet] = React.useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Direcciones" />

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[3] }}>
        {addresses.isPending ? (
          <>
            <Skeleton w="100%" h={84} />
            <Skeleton w="100%" h={84} />
          </>
        ) : (
          addresses.data?.map((a) => (
            <Card key={a.id} style={{ flexDirection: "row", alignItems: "flex-start", gap: space[3], padding: space[3] }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: radius.card,
                  backgroundColor: c.primarySubtle,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <MapPin size={20} color={c.primarySubtleForeground} strokeWidth={2} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
                  <Text variant="title" style={{ fontSize: 15 }}>{a.label ?? "Dirección"}</Text>
                  {a.isDefault ? <StatusBadge tone="success">Predeterminada</StatusBadge> : null}
                </View>
                <Text variant="bodySm">{a.line}</Text>
                <Text variant="caption" tone="muted">{a.detail}</Text>
              </View>
            </Card>
          ))
        )}

        <Pressable
          onPress={() => setSheet(true)}
          accessibilityRole="button"
          accessibilityLabel="Agregar dirección"
          style={({ pressed }) => ({
            minHeight: layout.touchMin + 4,
            borderRadius: radius.control,
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: c.input,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: space[2],
            backgroundColor: pressed ? c.muted : "transparent",
          })}
        >
          <Plus size={18} color={c.foreground} strokeWidth={2} />
          <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>Agregar dirección</Text>
        </Pressable>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Check size={15} color={c.mutedForeground} strokeWidth={2} />
          <Text variant="caption" tone="muted" style={{ flex: 1 }}>
            La dirección predeterminada se usa al reservar; puedes cambiarla en cada visita.
          </Text>
        </View>
      </ScrollView>

      <AddAddressSheet key={sheet ? "open" : "closed"} visible={sheet} onClose={() => setSheet(false)} />
    </View>
  );
}
