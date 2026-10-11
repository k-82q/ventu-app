/**
 * Búsqueda de maestros por oficio, nombre o servicio. Reusa ProviderRow
 * (mismo look que los resultados por categoría) para no inventar un
 * segundo layout de fila. Sin filtros propios: son los de la categoría.
 */

import React from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, Search, X } from "lucide-react-native";
import { Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { ProviderRow } from "@/components/ProviderRow";
import { useSearchProviders } from "@/features/catalog/queries";
import { useDebouncedValue } from "@/features/catalog/use-debounced-value";

export default function Buscar() {
  const c = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = React.useState("");
  const debouncedQuery = useDebouncedValue(query, 300);
  const results = useSearchProviders(debouncedQuery);
  const tooShort = query.trim().length > 0 && query.trim().length < 2;

  return (
    <View style={{ flex: 1, backgroundColor: c.card }}>
      <View
        style={{
          paddingTop: Math.max(insets.top, space[4]) + space[1],
          paddingHorizontal: space[4],
          paddingBottom: space[3],
          backgroundColor: c.card,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
          flexDirection: "row",
          alignItems: "center",
          gap: space[2],
        }}
      >
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          style={{ width: layout.touchMin, height: layout.touchMin, marginLeft: -10, alignItems: "center", justifyContent: "center" }}
        >
          <ArrowLeft size={22} color={c.foreground} strokeWidth={2} />
        </Pressable>
        <View
          style={{
            flex: 1,
            height: layout.touchMin,
            borderWidth: 1,
            borderColor: c.input,
            borderRadius: radius.control,
            backgroundColor: c.background,
            flexDirection: "row",
            alignItems: "center",
            gap: space[2],
            paddingHorizontal: space[3],
          }}
        >
          <Search size={18} color={c.mutedForeground} strokeWidth={2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Gasfitería, SEC, cerrajería…"
            placeholderTextColor={c.mutedForeground}
            autoFocus
            style={{ flex: 1, fontFamily: "Inter-Regular", fontSize: 15, color: c.foreground }}
            accessibilityLabel="Buscar maestros"
          />
          {query ? (
            <Pressable onPress={() => setQuery("")} accessibilityRole="button" accessibilityLabel="Limpiar búsqueda">
              <X size={16} color={c.mutedForeground} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView style={{ flex: 1 }}>
        <ResultsBody query={query} tooShort={tooShort} results={results} />
      </ScrollView>
    </View>
  );
}

function ResultsBody({
  query,
  tooShort,
  results,
}: {
  query: string;
  tooShort: boolean;
  results: ReturnType<typeof useSearchProviders>;
}) {
  const router = useRouter();

  if (!query.trim()) {
    return (
      <View style={{ padding: space[4] }}>
        <Text variant="bodySm" tone="muted">Escribe un oficio, un nombre o un servicio.</Text>
      </View>
    );
  }
  if (tooShort) {
    return (
      <View style={{ padding: space[4] }}>
        <Text variant="bodySm" tone="muted">Escribe al menos 2 letras.</Text>
      </View>
    );
  }
  if (results.isPending) {
    return (
      <View style={{ padding: space[4], gap: space[3] }}>
        <Skeleton w="100%" h={72} />
        <Skeleton w="100%" h={72} />
      </View>
    );
  }
  if (results.isError) {
    return (
      <View style={{ padding: space[4] }}>
        <Text variant="bodySm" tone="muted">{String((results.error as Error)?.message)}</Text>
      </View>
    );
  }
  if (!results.data?.length) {
    return (
      <View style={{ padding: space[4] }}>
        <Text variant="title">Sin resultados</Text>
        <Text variant="bodySm" tone="muted">Prueba con otro oficio o el nombre del maestro.</Text>
      </View>
    );
  }
  return (
    <>
      {results.data.map((p) => (
        <ProviderRow key={p.id} provider={p} onPress={() => router.push({ pathname: "/provider/[id]", params: { id: p.id } })} />
      ))}
    </>
  );
}
