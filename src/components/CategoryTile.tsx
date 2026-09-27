/**
 * Tarjeta de oficio: icono en tono NEUTRO (no verde) para que la
 * portada no sea un monocromo de marca. El verde queda para acciones.
 */

import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronRight, Key, Paintbrush, Wrench, Zap } from "lucide-react-native";
import { Card, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { radius, space } from "@/theme/tokens";
import type { Category } from "@/api/types";

const CAT_ICON = { wrench: Wrench, zap: Zap, key: Key, paintbrush: Paintbrush } as const;

export function CategoryTile({ category }: { category: Category }) {
  const c = useTheme();
  const router = useRouter();
  const Icon = CAT_ICON[category.icon] ?? Wrench;

  return (
    <Card
      onPress={() => router.push({ pathname: "/category/[slug]", params: { slug: category.slug } })}
      style={{ flexGrow: 1, flexBasis: "46%", gap: space[3], padding: space[3] }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: radius.control,
            backgroundColor: c.secondary,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon size={20} color={c.foreground} strokeWidth={2} />
        </View>
        <ChevronRight size={18} color={c.mutedForeground} strokeWidth={2} />
      </View>
      <View style={{ gap: 1 }}>
        <Text variant="title" style={{ fontSize: 15 }} numberOfLines={1}>{category.name}</Text>
        <Text variant="caption" tone="muted" style={{ fontVariant: ["tabular-nums"] }}>
          {category.providerCount} maestros
        </Text>
      </View>
    </Card>
  );
}
