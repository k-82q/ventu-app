/**
 * Barra inferior fija para la acción principal de una pantalla
 * (pagar, firmar). Respeta el área segura inferior.
 */

import React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";

export function StickyFooter({ children }: { children: React.ReactNode }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        backgroundColor: c.card,
        borderTopWidth: 1,
        borderTopColor: c.border,
        paddingHorizontal: space[4],
        paddingTop: space[3],
        paddingBottom: insets.bottom + space[2],
        gap: space[2],
      }}
    >
      {children}
    </View>
  );
}
