/**
 * Hoja para cambiar la comuna del cliente (`profiles.default_comuna_id`).
 */

import React from "react";
import { Pressable, View } from "react-native";
import { Check } from "lucide-react-native";
import { Alert as VAlert, BottomSheet, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, space } from "@/theme/tokens";
import { useComunas } from "@/features/catalog/queries";
import type { Comuna } from "@/api/types";

export function ComunaPickerSheet({
  visible,
  current,
  pending,
  failed,
  onSelect,
  onClose,
}: {
  visible: boolean;
  current: string | undefined;
  pending: boolean;
  failed: boolean;
  onSelect: (comuna: Comuna) => void;
  onClose: () => void;
}) {
  const comunas = useComunas();

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Cambiar comuna">
      <View style={{ gap: space[1] }}>
        {failed ? (
          <VAlert tone="destructive" title="No pudimos cambiar la comuna">
            Revisa tu conexión y vuelve a intentarlo.
          </VAlert>
        ) : null}
        {comunas.isPending ? (
          <>
            <Skeleton w="100%" h={44} />
            <Skeleton w="100%" h={44} />
          </>
        ) : (
          comunas.data?.map((cm) => (
            <ComunaRow
              key={cm.id}
              comuna={cm}
              active={cm.name === current}
              disabled={pending}
              onPress={() => onSelect(cm)}
            />
          ))
        )}
      </View>
    </BottomSheet>
  );
}

function ComunaRow({
  comuna,
  active,
  disabled,
  onPress,
}: {
  comuna: Comuna;
  active: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      style={({ pressed }) => ({
        minHeight: layout.touchMin,
        paddingHorizontal: space[2],
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        opacity: disabled && !active ? 0.5 : 1,
        backgroundColor: pressed ? c.muted : "transparent",
      })}
    >
      <Text variant="body" style={{ fontFamily: active ? "Inter-Bold" : "Inter-Regular" }}>
        {comuna.name}
      </Text>
      {active ? <Check size={18} color={c.primary} strokeWidth={2.5} /> : null}
    </Pressable>
  );
}
