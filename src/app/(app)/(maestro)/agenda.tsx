/**
 * Agenda del maestro: selector de día y visitas con acciones de terreno.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Card, SectionHeader, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { radius, space } from "@/theme/tokens";
import { MaestroHeader } from "@/components/MaestroHeader";
import { VisitCard } from "@/components/VisitCard";
import { useToast } from "@/theme/toast";
import { useMaestroVisits, useRequestVisitCompletion, useStartVisit } from "@/features/maestro/queries";
import { useUserProfile } from "@/features/account/queries";
import type { MaestroVisit } from "@/api/types";

const DAY_COUNT = 4;

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function buildDays(): Date[] {
  const today = startOfDay(new Date());
  return Array.from({ length: DAY_COUNT }, (_, i) => {
    const date = new Date(today);
    date.setDate(date.getDate() + i);
    return date;
  });
}

function dayTabLabel(date: Date, offset: number): string {
  if (offset === 0) return "Hoy";
  if (offset === 1) return "Mañana";
  const label = date.toLocaleDateString("es-CL", { weekday: "short" }).replace(".", "");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function sectionTitle(date: Date): string {
  const label = date.toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default function Agenda() {
  const c = useTheme();
  const router = useRouter();
  const toast = useToast();
  const visits = useMaestroVisits();
  const profile = useUserProfile();
  const start = useStartVisit();
  const complete = useRequestVisitCompletion();
  const [day, setDay] = React.useState(0);
  const days = buildDays();
  const selectedDate = days[day];
  const dayVisits = visits.data?.filter((v) => isSameDay(new Date(v.scheduledAt), selectedDate)) ?? [];

  const advancingId = start.isPending
    ? start.variables?.bookingId
    : complete.isPending
      ? complete.variables?.bookingId
      : undefined;

  const onAdvance = (v: MaestroVisit) => {
    if (v.status === "awaiting_confirmation" || v.status === "awaiting_client_signature" || v.status === "awaiting_support") {
      router.push({ pathname: "/reserva/[id]", params: { id: v.id } });
      return;
    }
    const options = {
      onError: (e: unknown) => toast(e instanceof Error ? e.message : "No pudimos actualizar la visita"),
      onSuccess: v.status === "en_route"
        ? () => router.push({ pathname: "/reserva/[id]", params: { id: v.id } })
        : undefined,
    };
    if (v.status === "confirmed") {
      start.mutate({ bookingId: v.id, expectedStatus: v.bookingStatus }, options);
    } else {
      complete.mutate({ bookingId: v.id }, options);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <MaestroHeader title="Agenda" subtitle={profile.data?.name} />

      <ScrollView contentContainerStyle={{ padding: space[4], gap: space[4] }}>
        <View style={{ flexDirection: "row", gap: space[2] }}>
          {days.map((date, i) => (
            <DayTab
              key={date.toISOString()}
              label={dayTabLabel(date, i)}
              count={visits.data?.filter((v) => isSameDay(new Date(v.scheduledAt), date)).length ?? 0}
              selected={i === day}
              onPress={() => setDay(i)}
            />
          ))}
        </View>

        <View style={{ gap: space[2] }}>
          <SectionHeader title={sectionTitle(selectedDate)} />
          {visits.isPending ? (
            <>
              <Skeleton w="100%" h={150} />
              <Skeleton w="100%" h={150} />
            </>
          ) : dayVisits.length ? (
            dayVisits.map((v) => (
              <VisitCard key={v.id} visit={v} pending={advancingId === v.id} onAdvance={() => onAdvance(v)} />
            ))
          ) : (
            <Card style={{ gap: space[1] }}>
              <Text variant="title">Sin visitas este día</Text>
              <Text variant="bodySm" tone="muted">Revisa otro día o espera nuevas solicitudes aceptadas.</Text>
            </Card>
          )}
        </View>

        <Text variant="caption" tone="muted">
          El cierre del servicio y el estado del pago se muestran por separado según la respuesta del backend.
        </Text>
      </ScrollView>
    </View>
  );
}

function DayTab({
  label,
  count,
  selected,
  onPress,
}: {
  label: string;
  count: number;
  selected: boolean;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={{
        flex: 1,
        minHeight: 56,
        borderRadius: radius.control,
        backgroundColor: selected ? c.primarySubtle : c.card,
        borderWidth: 1,
        borderColor: selected ? c.primary : c.border,
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
      }}
    >
      <Text
        variant="bodySm"
        style={{
          color: selected ? c.primarySubtleForeground : c.foreground,
          fontFamily: selected ? "Inter-Bold" : "Inter-Regular",
        }}
      >
        {label}
      </Text>
      <Text
        variant="caption"
        style={{ color: selected ? c.primarySubtleForeground : c.mutedForeground, fontVariant: ["tabular-nums"] }}
      >
        {count === 1 ? "1 visita" : `${count} visitas`}
      </Text>
    </Pressable>
  );
}
