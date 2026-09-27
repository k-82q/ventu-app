/**
 * Documentos legales del cliente. Enlaces a los términos que aplican
 * a cada visita; el detalle vive en la web pública de Ventu.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight, FileText } from "lucide-react-native";
import { Card, Divider, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useToast } from "@/theme/toast";

const DOCS = [
  ["Términos y condiciones", "Reglas del servicio y del pago en custodia."],
  ["Política de privacidad", "Qué datos tratamos y con quién los compartimos."],
  ["Política de garantía", "Cobertura de 6 meses y cómo activarla."],
  ["Boletas y comprobantes", "Descarga las boletas de tus visitas pagadas."],
] as const;

export default function Documentos() {
  const c = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Documentos legales" />

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[3] }}>
        <Card style={{ padding: 0 }}>
          {DOCS.map(([label, desc], i) => (
            <React.Fragment key={label}>
              {i > 0 && <Divider />}
              <Pressable
                onPress={() => toast(`“${label}” se abrirá en la web de Ventu`)}
                accessibilityRole="button"
                accessibilityLabel={label}
                style={({ pressed }) => ({
                  minHeight: layout.touchMin + 8,
                  paddingHorizontal: space[3],
                  paddingVertical: space[3],
                  flexDirection: "row",
                  alignItems: "center",
                  gap: space[3],
                  backgroundColor: pressed ? c.muted : "transparent",
                })}
              >
                <FileText size={18} color={c.mutedForeground} strokeWidth={2} />
                <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                  <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>{label}</Text>
                  <Text variant="caption" tone="muted">{desc}</Text>
                </View>
                <ChevronRight size={18} color={c.mutedForeground} strokeWidth={2} />
              </Pressable>
            </React.Fragment>
          ))}
        </Card>

        <Text variant="caption" tone="muted">
          Ventu · Santiago RM · Versión 1.0.0 · SEC y SII vigentes.
        </Text>
      </ScrollView>
    </View>
  );
}
