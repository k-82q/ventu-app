/**
 * Perfil del modo maestro: identidad, estado de onboarding financiero
 * y regreso al modo cliente (cuenta única con modo proveedor).
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { Avatar, Card, Credential, Divider, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { MaestroHeader } from "@/components/MaestroHeader";

const ROWS = [
  { label: "Servicios publicados", href: "/maestro/servicios" },
  { label: "Disponibilidad", href: "/maestro/disponibilidad" },
  { label: "Datos bancarios", href: "/maestro/datos-bancarios" },
  { label: "Documentos legales", href: "/cuenta/documentos" },
] as const;

export default function PerfilMaestro() {
  const c = useTheme();
  const router = useRouter();

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <MaestroHeader title="Perfil" />

      <ScrollView contentContainerStyle={{ padding: space[4], gap: space[3] }}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: space[3], padding: space[3] }}>
          <Avatar initials="RA" size={52} />
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <Text variant="title">Rodrigo Aravena</Text>
            <Text variant="bodySm" tone="muted">Gasfitería · Ñuñoa</Text>
            <Credential>SEC Clase 3</Credential>
          </View>
        </Card>

        <Card style={{ gap: space[2], padding: space[3] }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text variant="bodySm" style={{ fontFamily: "Inter-Bold" }}>Onboarding financiero</Text>
            <StatusBadge tone="success">Completo</StatusBadge>
          </View>
          <Text variant="bodySm" tone="muted">
            Cuenta verificada para recibir transferencias. Los pagos se liberan
            tras la firma de conformidad del cliente.
          </Text>
        </Card>

        <Card style={{ padding: 0 }}>
          {ROWS.map(({ label, href }, i) => (
            <React.Fragment key={label}>
              {i > 0 && <Divider />}
              <Pressable
                onPress={() => router.push(href)}
                accessibilityRole="button"
                accessibilityLabel={label}
                style={({ pressed }) => ({
                  minHeight: layout.touchMin + 4,
                  paddingHorizontal: space[4],
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: pressed ? c.muted : "transparent",
                })}
              >
                <Text variant="body">{label}</Text>
                <ChevronRight size={18} color={c.mutedForeground} strokeWidth={2} />
              </Pressable>
            </React.Fragment>
          ))}
        </Card>

        <Pressable
          onPress={() => router.replace("/")}
          accessibilityRole="button"
          style={({ pressed }) => ({
            height: layout.touchMin + 4,
            borderRadius: radius.control,
            borderWidth: 1,
            borderColor: c.input,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: pressed ? c.muted : "transparent",
          })}
        >
          <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>Volver al modo cliente</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
