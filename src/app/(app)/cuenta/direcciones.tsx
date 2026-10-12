/**
 * Direcciones guardadas del cliente. Una queda marcada como
 * predeterminada: es la que propone el embudo de reserva.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, Plus } from "lucide-react-native";
import { Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { AddAddressSheet } from "@/components/AddAddressSheet";
import { AddressRow } from "@/components/AddressRow";
import { useToast } from "@/theme/toast";
import { useAddresses, useDeleteAddress, useSetDefaultAddress } from "@/features/catalog/queries";

export default function Direcciones() {
  const c = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const addresses = useAddresses();
  const setDefault = useSetDefaultAddress();
  const remove = useDeleteAddress();
  const [sheet, setSheet] = React.useState(false);
  const busyId = setDefault.isPending ? setDefault.variables : remove.isPending ? remove.variables : undefined;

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
            <AddressRow
              key={a.id}
              address={a}
              busy={busyId === a.id}
              onSetDefault={() =>
                setDefault.mutate(a.id, { onError: () => toast("No pudimos cambiar la predeterminada") })
              }
              onDelete={() => remove.mutate(a.id, { onError: () => toast("No pudimos eliminar la dirección") })}
            />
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
