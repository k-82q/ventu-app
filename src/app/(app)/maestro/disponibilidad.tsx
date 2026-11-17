/**
 * Franjas de disponibilidad del maestro, agrupadas por día. Determinan
 * el "Hoy"/"Mañana" que ve el cliente al elegir maestro.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Plus, Trash2 } from "lucide-react-native";
import { Card, SectionHeader, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { AvailabilitySlotSheet } from "@/components/AvailabilitySlotSheet";
import { useToast } from "@/theme/toast";
import { useCreateAvailabilitySlot, useDeleteAvailabilitySlot, useMyAvailability } from "@/features/maestro/queries";
import type { ProviderAvailabilitySlot } from "@/api/provider-settings-types";

const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export default function Disponibilidad() {
  const c = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const slots = useMyAvailability();
  const create = useCreateAvailabilitySlot();
  const remove = useDeleteAvailabilitySlot();
  const [sheet, setSheet] = React.useState(false);

  const onDelete = (slot: ProviderAvailabilitySlot) =>
    remove.mutate(slot.id, { onError: () => toast("No pudimos eliminar la franja") });

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Disponibilidad" />

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[3] }}>
        {slots.isPending ? (
          <>
            <Skeleton w="100%" h={60} />
            <Skeleton w="100%" h={60} />
          </>
        ) : slots.data?.length ? (
          <View style={{ gap: space[2] }}>
            <SectionHeader title="Tus franjas" />
            <Card style={{ padding: 0 }}>
              {slots.data.map((slot, i) => (
                <SlotRow key={slot.id} slot={slot} divider={i > 0} onDelete={() => onDelete(slot)} />
              ))}
            </Card>
          </View>
        ) : (
          <Card style={{ gap: space[1] }}>
            <Text variant="title">Sin franjas registradas</Text>
            <Text variant="bodySm" tone="muted">Agrega al menos una para que te puedan reservar.</Text>
          </Card>
        )}

        <Pressable
          onPress={() => setSheet(true)}
          accessibilityRole="button"
          accessibilityLabel="Agregar franja"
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
          <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>Agregar franja</Text>
        </Pressable>
      </ScrollView>

      <AvailabilitySlotSheet
        key={sheet ? "open" : "closed"}
        visible={sheet}
        pending={create.isPending}
        failed={create.isError}
        onSubmit={(input) => create.mutate(input, { onSuccess: () => setSheet(false) })}
        onClose={() => setSheet(false)}
      />
    </View>
  );
}

function SlotRow({
  slot,
  divider,
  onDelete,
}: {
  slot: ProviderAvailabilitySlot;
  divider: boolean;
  onDelete: () => void;
}) {
  const c = useTheme();
  return (
    <View
      style={{
        paddingHorizontal: space[3],
        paddingVertical: space[3],
        borderTopWidth: divider ? 1 : 0,
        borderTopColor: c.border,
        flexDirection: "row",
        alignItems: "center",
        gap: space[3],
      }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>{WEEKDAYS[slot.weekday]}</Text>
        <Text variant="caption" tone="muted" style={{ fontVariant: ["tabular-nums"] }}>
          {slot.startTime} – {slot.endTime}
        </Text>
      </View>
      <Pressable onPress={onDelete} accessibilityRole="button" accessibilityLabel={`Eliminar franja de ${WEEKDAYS[slot.weekday]}`} style={{ padding: (layout.touchMin - 18) / 2, margin: -(layout.touchMin - 18) / 2 }}>
        <Trash2 size={18} color={c.destructive} strokeWidth={2} />
      </Pressable>
    </View>
  );
}
