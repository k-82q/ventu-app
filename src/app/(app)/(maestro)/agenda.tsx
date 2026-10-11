/**
 * Agenda del maestro: selector de día y visitas con acciones de terreno.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SectionHeader, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { radius, space } from "@/theme/tokens";
import { MaestroHeader } from "@/components/MaestroHeader";
import { VisitCard } from "@/components/VisitCard";
import { useToast } from "@/theme/toast";
import { useMaestroVisits, useRequestVisitCompletion, useStartVisit } from "@/features/maestro/queries";
import type { MaestroVisit } from "@/api/types";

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
  const start = useStartVisit();
  const complete = useRequestVisitCompletion();
  const [day, setDay] = React.useState(0);

  const advancingId = start.isPending
    ? start.variables?.bookingId
    : complete.isPending
      ? complete.variables?.bookingId
      : undefined;

  const onAdvance = (v: MaestroVisit) => {
    const mutation = v.status === "confirmed" ? start : complete;
    mutation.mutate(
      { bookingId: v.id, expectedStatus: v.bookingStatus },
      { onError: (e) => toast(e instanceof Error ? e.message : "No pudimos actualizar la visita") },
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
              <VisitCard key={v.id} visit={v} pending={advancingId === v.id} onAdvance={() => onAdvance(v)} />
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
