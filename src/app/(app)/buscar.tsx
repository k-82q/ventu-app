/**
 * Búsqueda de servicios por título, dentro de la comuna elegida en
 * Explorar. El input consulta con debounce; cada resultado lleva a su
 * oficio, donde se elige al maestro.
 */

import React from "react";
import { FlatList, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card, Input, Price, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useServiceSearch } from "@/features/catalog/queries";
import { useSelectedComuna } from "@/features/catalog/comuna";
import { useDebouncedValue } from "@/features/catalog/use-debounced-value";

export default function Buscar() {
  const c = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const comuna = useSelectedComuna();
  const [text, setText] = React.useState("");
  const term = useDebouncedValue(text, 300);
  const results = useServiceSearch(term, comuna.id);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Buscar" subtitle={comuna.id ? comuna.name : "Todas las comunas"}>
        <Input
          value={text}
          onChangeText={setText}
          placeholder="Gasfitería, SEC, cerrajería"
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Buscar servicios"
        />
      </ScreenHeader>
      <FlatList
        data={results.data ?? []}
        keyExtractor={(s) => s.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[3] }}
        ListEmptyComponent={<SearchEmpty term={term} pending={results.isFetching} failed={results.isError} />}
        renderItem={({ item }) => (
          <Card
            onPress={() => router.push({ pathname: "/category/[slug]", params: { slug: item.categorySlug } })}
            style={{ flexDirection: "row", alignItems: "center", gap: space[3], padding: space[3] }}
          >
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text variant="title" numberOfLines={2}>{item.title}</Text>
              <Text variant="caption" tone="muted">Garantía {item.warrantyMonths} meses</Text>
            </View>
            <Price value={item.priceClp} size={16} />
          </Card>
        )}
      />
    </View>
  );
}

function SearchEmpty({ term, pending, failed }: { term: string; pending: boolean; failed: boolean }) {
  if (pending) return <Skeleton w="100%" h={72} />;
  const message = failed
    ? "No pudimos buscar. Revisa tu conexión e inténtalo de nuevo."
    : term.trim().length < 2
      ? "Escribe al menos 2 letras para buscar."
      : `No encontramos servicios con «${term.trim()}».`;
  return <Text variant="bodySm" tone="muted">{message}</Text>;
}
