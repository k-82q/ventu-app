/**
 * Hoja para elegir la comuna de Explorar: «Todas las comunas» y la
 * lista sembrada en `comunas`. Al elegir se cierra; la selección se
 * guarda en el dispositivo (features/catalog/comuna).
 */

import React from "react";
import { Pressable, View } from "react-native";
import { Check } from "lucide-react-native";
import { BottomSheet, Divider, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, space } from "@/theme/tokens";
import { useToast } from "@/theme/toast";
import { useComunas, useSelectComuna } from "@/features/catalog/comuna";

export function ComunaPickerSheet({
  visible,
  selectedId,
  onClose,
}: {
  visible: boolean;
  selectedId: string | null;
  onClose: () => void;
}) {
  const toast = useToast();
  const comunas = useComunas();
  const select = useSelectComuna();

  const choose = (id: string | null) => {
    select.mutate(id, { onError: () => toast("Usaremos esta comuna, pero no pudimos recordarla en este dispositivo") });
    onClose();
  };

  const options = [{ id: null, name: "Todas las comunas" }, ...(comunas.data ?? [])];

  return (
    <BottomSheet visible={visible} onClose={onClose} title="¿Dónde necesitas el servicio?">
      {comunas.isPending ? (
        <Skeleton w="100%" h={220} />
      ) : comunas.isError ? (
        <Text variant="bodySm" tone="muted">No pudimos cargar las comunas. Cierra e inténtalo de nuevo.</Text>
      ) : (
        options.map((o, i) => (
          <React.Fragment key={o.id ?? "all"}>
            {i > 0 && <Divider />}
            <ComunaRow name={o.name} selected={o.id === selectedId} onPress={() => choose(o.id)} />
          </React.Fragment>
        ))
      )}
    </BottomSheet>
  );
}

function ComunaRow({ name, selected, onPress }: { name: string; selected: boolean; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => ({
        minHeight: layout.touchMin,
        flexDirection: "row",
        alignItems: "center",
        gap: space[2],
        paddingHorizontal: space[1],
        backgroundColor: pressed ? c.muted : "transparent",
      })}
    >
      <Text variant="body" style={{ flex: 1, fontFamily: selected ? "Inter-Bold" : "Inter-Regular" }}>
        {name}
      </Text>
      <View style={{ width: 20 }}>
        {selected ? <Check size={18} color={c.primary} strokeWidth={2.5} /> : null}
      </View>
    </Pressable>
  );
}
