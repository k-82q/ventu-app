/**
 * Agenda del maestro: selector de día y visitas con acciones de terreno.
 */

import React from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { Clock, Phone } from "lucide-react-native";
import { Avatar, Card, Divider, SectionHeader, Skeleton, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { radius, space } from "@/theme/tokens";
import { MaestroHeader } from "@/components/MaestroHeader";
import { useToast } from "@/theme/toast";
import { useMaestroVisits } from "@/features/maestro/queries";

const DAYS: [string, string, boolean][] = [
  ["Hoy", "2 visitas", true],
  ["Mañana", "3 visitas", false],
  ["Mié", "1 visita", false],
  ["Jue", "0 visitas", false],
];

export default function Agenda() {
  const c = useTheme();
  const toast = useToast();
  const visits = useMaestroVisits();
  const [day, setDay] = React.useState(0);

  const call = (name: string, phone: string | undefined) => {
    if (!phone) {
      toast(`${name} no dejó un teléfono de contacto`);
      return;
    }
    Linking.openURL(`tel:${phone.replace(/[^\d+]/g, "")}`).catch(() =>
      toast("Este dispositivo no puede hacer llamadas"),
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <MaestroHeader title="Agenda" subtitle="Rodrigo Aravena · Gasfitería · SEC Clase 3" />

      <ScrollView contentContainerStyle={{ padding: space[4], gap: space[4] }}>
        {/* Selector de día */}
        <View style={{ flexDirection: "row", gap: space[2] }}>
          {DAYS.map(([label, count], i) => {
            const on = i === day;
            return (
              <Pressable
                key={label}
                onPress={() => setDay(i)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={{
                  flex: 1,
                  minHeight: 56,
                  borderRadius: radius.control,
                  backgroundColor: on ? c.primarySubtle : c.card,
                  borderWidth: 1,
                  borderColor: on ? c.primary : c.border,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 2,
                }}
              >
                <Text
                  variant="bodySm"
                  style={{
                    color: on ? c.primarySubtleForeground : c.foreground,
                    fontFamily: on ? "Inter-Bold" : "Inter-Regular",
                  }}
                >
                  {label}
                </Text>
                <Text
                  variant="caption"
                  style={{ color: on ? c.primarySubtleForeground : c.mutedForeground, fontVariant: ["tabular-nums"] }}
                >
                  {count}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ gap: space[2] }}>
          <SectionHeader title="Martes 9 de septiembre" />
          {visits.isPending ? (
            <>
              <Skeleton w="100%" h={150} />
              <Skeleton w="100%" h={150} />
            </>
          ) : (
            visits.data?.map((v) => (
              <Card key={v.id} style={{ gap: space[2] + 2, padding: space[3] + 2 }}>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space[3] }}>
                  <Avatar initials={v.clientInitials} />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text variant="title">{v.clientName}</Text>
                    <Text variant="bodySm" tone="muted">{v.serviceName}</Text>
                  </View>
                  <StatusBadge tone={v.status === "en_route" ? "success" : "neutral"}>
                    {v.status === "en_route" ? "En ruta" : "Confirmada"}
                  </StatusBadge>
                </View>
                <Divider />
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Clock size={16} color={c.mutedForeground} strokeWidth={2} />
                  <Text variant="bodySm" tone="muted" style={{ fontVariant: ["tabular-nums"] }}>
                    {v.slotLabel}
                  </Text>
                  <Text variant="bodySm" tone="muted">·</Text>
                  <Text variant="bodySm" tone="muted" numberOfLines={1} style={{ flex: 1 }}>
                    {v.address}
                  </Text>
                </View>
                <View style={{ flexDirection: "row", gap: space[2] }}>
                  <Pressable
                    onPress={() => call(v.clientName, v.clientPhone)}
                    accessibilityRole="button"
                    accessibilityLabel={`Llamar a ${v.clientName}`}
                    style={{
                      flex: 1,
                      height: 44,
                      borderRadius: radius.control,
                      borderWidth: 1,
                      borderColor: c.input,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                    }}
                  >
                    <Phone size={16} color={c.foreground} strokeWidth={2} />
                    <Text variant="bodySm" style={{ fontFamily: "Inter-Bold" }}>Llamar</Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      toast(
                        v.status === "en_route"
                          ? "Registrar llegada estará disponible pronto"
                          : "Iniciar ruta estará disponible pronto",
                      )
                    }
                    accessibilityRole="button"
                    style={({ pressed }) => ({
                      flex: 1,
                      height: 44,
                      borderRadius: radius.control,
                      backgroundColor: pressed ? c.primaryActive : c.primary,
                      alignItems: "center",
                      justifyContent: "center",
                    })}
                  >
                    <Text variant="bodySm" style={{ color: c.primaryForeground, fontFamily: "Inter-Bold" }}>
                      {v.status === "en_route" ? "Llegué a la visita" : "Iniciar ruta"}
                    </Text>
                  </Pressable>
                </View>
              </Card>
            ))
          )}
        </View>

        <Text variant="caption" tone="muted">
          El pago de cada visita se libera cuando el cliente firma la conformidad.
        </Text>
      </ScrollView>
    </View>
  );
}
