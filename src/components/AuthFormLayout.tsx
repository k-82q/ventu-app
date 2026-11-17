/**
 * Marco de las pantallas de acceso. Una banda superior con el sello de custodia
 * de Ventu —lo que distingue al producto— y, montada encima, una hoja con el
 * formulario. Contenido desplazable que esquiva el teclado.
 */

import React from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ShieldCheck } from "lucide-react-native";
import { Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { radius, space } from "@/theme/tokens";

export function AuthFormLayout({
  title,
  subtitle,
  footer,
  children,
}: {
  title: string;
  subtitle: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.primarySubtle }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <CustodyHero top={Math.max(insets.top, space[4]) + space[6]} />
        <View
          style={{
            flexGrow: 1,
            backgroundColor: c.background,
            borderTopLeftRadius: radius.expressive,
            borderTopRightRadius: radius.expressive,
            paddingTop: space[6],
            paddingBottom: insets.bottom + space[4],
            paddingHorizontal: space[4],
            gap: space[5],
          }}
        >
          <View style={{ gap: space[1] }}>
            <Text variant="headline" accessibilityRole="header">{title}</Text>
            <Text variant="body" tone="muted">{subtitle}</Text>
          </View>
          <View style={{ gap: space[4] }}>{children}</View>
          {footer ? <View style={{ alignItems: "center" }}>{footer}</View> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Banda superior: sello de custodia, marca y la promesa del producto. */
function CustodyHero({ top }: { top: number }) {
  const c = useTheme();
  return (
    <View style={{ paddingTop: top, paddingHorizontal: space[4], paddingBottom: space[8], gap: space[4] }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
        <View style={{
          width: 44, height: 44, borderRadius: radius.control,
          backgroundColor: c.card, alignItems: "center", justifyContent: "center",
        }}>
          <ShieldCheck size={24} color={c.primary} strokeWidth={2.2} />
        </View>
        <Text style={{ fontFamily: "Inter-Black", fontSize: 24, letterSpacing: -0.6, color: c.primarySubtleForeground }}>
          Ventu
        </Text>
      </View>
      <Text variant="body" style={{ color: c.primarySubtleForeground }}>
        Tu pago queda en custodia hasta que el trabajo esté conforme.
      </Text>
    </View>
  );
}
