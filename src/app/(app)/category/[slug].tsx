/**
 * 2 · Resultados de maestros — layout H1: carril de filtros + filas
 * comparables. Filtros completos en hoja inferior (no modal centrado).
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useQueries } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, SlidersHorizontal } from "lucide-react-native";
import { BottomSheet, Button, SectionHeader, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { ProviderRow } from "@/components/ProviderRow";
import { Chip } from "@/components/Chip";
import { useCategoryBySlug, useProvidersByCategory } from "@/features/catalog/queries";
import { useUserProfile } from "@/features/account/queries";
import * as api from "@/api/client";

type SortMode = "rating" | "price";

export default function Resultados() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const c = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const category = useCategoryBySlug(slug);
  const providers = useProvidersByCategory(slug);
  const profile = useUserProfile();
  const comuna = profile.data?.comuna;

  const [onlyToday, setOnlyToday] = React.useState(false);
  const [onlySec, setOnlySec] = React.useState(false);
  const [onlyComuna, setOnlyComuna] = React.useState(false);
  const [sort, setSort] = React.useState<SortMode>("rating");
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const availability = useQueries({
    queries: (providers.data ?? []).map((provider) => ({
      queryKey: ["provider-availability", provider.id, provider.availabilityServiceId],
      queryFn: () => api.getNextSlotState(provider.id, provider.availabilityServiceId!),
      enabled: !!provider.availabilityServiceId,
      retry: false,
      staleTime: 60_000,
    })),
  });

  const providerRows = (providers.data ?? []).map((provider, index) => {
    const query = availability[index];
    if (query?.isPending) return { ...provider, availabilityState: "loading" as const };
    if (query?.isError || query?.data?.state === "error") {
      return {
        ...provider,
        availabilityState: "error" as const,
        availabilityError: query.error instanceof Error ? query.error.message : query.data?.error,
        nextSlot: query.data?.nextSlot ?? provider.nextSlot,
      };
    }
    if (query?.data) {
      return {
        ...provider,
        availabilityState: query.data.state,
        nextSlot: query.data.nextSlot,
      };
    }
    return provider;
  });

  const activeCount =
    (onlyToday ? 1 : 0) + (onlySec ? 1 : 0) + (onlyComuna ? 1 : 0) + (sort === "price" ? 1 : 0);

  const rows = React.useMemo(() => {
    let list = providerRows;
    if (onlyToday) {
      list = list.filter((p) =>
        p.availabilityState !== "empty" &&
        p.availabilityState !== "available" || p.nextSlot.today,
      );
    }
    if (onlySec) list = list.filter((p) => !!p.credential);
    if (onlyComuna && comuna) list = list.filter((p) => p.comuna === comuna);
    return [...list].sort((a, b) =>
      sort === "price" ? a.visitPriceClp - b.visitPriceClp : b.rating - a.rating,
    );
  }, [providerRows, onlyToday, onlySec, onlyComuna, comuna, sort]);

  return (
    <View style={{ flex: 1, backgroundColor: c.card }}>
      {/* Cabecera */}
      <View
        style={{
          paddingTop: Math.max(insets.top, space[4]) + space[1],
          paddingHorizontal: space[4],
          paddingBottom: space[3],
          backgroundColor: c.card,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
          gap: space[3],
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Volver"
            style={{
              width: layout.touchMin,
              height: layout.touchMin,
              marginLeft: -10,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ArrowLeft size={22} color={c.foreground} strokeWidth={2} />
          </Pressable>
          <View style={{ gap: 1, minWidth: 0 }}>
            <Text variant="title" accessibilityRole="header">{category.data?.name ?? ""}</Text>
            <Text variant="caption" tone="muted">
              {comuna ?? "Todo Santiago"} · {onlyToday ? "hoy" : "próximos días"} · {rows.length} maestros
            </Text>
          </View>
        </View>

        {/* Carril de filtros */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }}>
          <Chip
            active={false}
            onPress={() => setSheetOpen(true)}
            label={activeCount > 0 ? `Filtros · ${activeCount}` : "Filtros"}
            icon={<SlidersHorizontal size={16} color={c.foreground} strokeWidth={2} />}
            bold
          />
          <Chip active={onlyToday} onPress={() => setOnlyToday(!onlyToday)} label="Disponible hoy" />
          <Chip active={onlySec} onPress={() => setOnlySec(!onlySec)} label="SEC vigente" />
          {comuna ? (
            <Chip active={onlyComuna} onPress={() => setOnlyComuna(!onlyComuna)} label={`En ${comuna}`} />
          ) : null}
          <Chip
            active={sort === "price"}
            onPress={() => setSort(sort === "price" ? "rating" : "price")}
            label="Menor precio"
          />
        </ScrollView>
      </View>

      {/* Filas comparables */}
      <ScrollView style={{ flex: 1 }}>
        {providers.isPending ? (
          <View style={{ padding: space[4], gap: space[3] }}>
            <Skeleton w="100%" h={72} />
            <Skeleton w="100%" h={72} />
            <Skeleton w="100%" h={72} />
          </View>
        ) : providers.isError ? (
          <View style={{ padding: space[4] }}>
            <Text variant="bodySm" tone="muted">{String((providers.error as Error)?.message)}</Text>
          </View>
        ) : (
          rows.map((p) => (
            <ProviderRow
              key={p.id}
              provider={p}
              onPress={() => router.push({ pathname: "/provider/[id]", params: { id: p.id } })}
            />
          ))
        )}
        <View style={{ padding: space[4], paddingTop: space[1] }}>
          <Text variant="caption" tone="muted">
            Precio de visita diagnóstica. El total se confirma en terreno antes de pagar.
          </Text>
        </View>
      </ScrollView>

      {/* Hoja inferior de filtros */}
      <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="Filtros">
        <View style={{ gap: space[4], paddingBottom: space[2] }}>
          <ToggleRow label="Disponible hoy" value={onlyToday} onChange={setOnlyToday} />
          <ToggleRow label="Solo con SEC vigente" value={onlySec} onChange={setOnlySec} />
          {comuna ? (
            <ToggleRow label={`Solo en ${comuna}`} value={onlyComuna} onChange={setOnlyComuna} />
          ) : null}
          <View style={{ gap: space[2] }}>
            <SectionHeader title="Ordenar por" />
            <View style={{ flexDirection: "row", gap: space[2] }}>
              <Chip active={sort === "rating"} onPress={() => setSort("rating")} label="Mejor calificación" />
              <Chip active={sort === "price"} onPress={() => setSort("price")} label="Menor precio" />
            </View>
          </View>
          <Button onPress={() => setSheetOpen(false)}>Ver {rows.length} maestros</Button>
        </View>
      </BottomSheet>
    </View>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={{
        minHeight: layout.touchMin,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Text variant="body">{label}</Text>
      <View
        style={{
          width: 44,
          height: 26,
          borderRadius: radius.pill,
          padding: 3,
          backgroundColor: value ? c.primary : c.muted,
          alignItems: value ? "flex-end" : "flex-start",
        }}
      >
        <View style={{ width: 20, height: 20, borderRadius: radius.pill, backgroundColor: c.card }} />
      </View>
    </Pressable>
  );
}
