/**
 * 1 · Explorar — portada del cliente.
 * Orden pensado: primero lo tuyo (próxima visita), luego explorar por
 * oficio (cuadrícula, no un carrusel de dos ítems que se ve roto), y
 * al final los servicios más pedidos. Sin repetir las categorías dos
 * veces. La nota de custodia va como texto al pie, una sola vez.
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { SectionHeader, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { ServiceCard } from "@/components/ServiceCard";
import { ExploreHeader } from "@/components/ExploreHeader";
import { NextVisitCard } from "@/components/NextVisitCard";
import { CategoryTile } from "@/components/CategoryTile";
import { useCategories, useFeaturedServices } from "@/features/catalog/queries";
import { useSelectedComuna } from "@/features/catalog/comuna";
import { useBookings } from "@/features/booking/queries";
import { useNotifications, useUserProfile } from "@/features/account/queries";

export default function Explorar() {
  const c = useTheme();
  const comuna = useSelectedComuna();
  const categories = useCategories(comuna.id, comuna.ready);
  const bookings = useBookings();
  const profile = useUserProfile();
  const feed = useNotifications();

  const next = bookings.data?.find((b) => b.status === "in_progress" || b.status === "accepted");
  const firstName = profile.data?.name.split(" ")[0];
  const unread = feed.data?.some((n) => n.unread) ?? false;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ExploreHeader firstName={firstName} unread={unread} />

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: space[6], gap: space[5] }}>
        {/* Próxima visita — el héroe de la portada: es lo único vivo
            y sensible al tiempo. Marco verde y ETA con protagonismo
            cuando el maestro va en ruta; el resto queda callado. */}
        {next ? (
          <View style={{ gap: space[3] }}>
            <SectionHeader title="Tu próxima visita" />
            <NextVisitCard next={next} />
          </View>
        ) : null}

        {/* Explora por oficio — cuadrícula 2 columnas */}
        <View style={{ gap: space[3] }}>
          <SectionHeader title="Explora por oficio" />
          {categories.isPending ? (
            <View style={{ flexDirection: "row", gap: space[3] }}>
              <Skeleton w="48%" h={96} />
              <Skeleton w="48%" h={96} />
            </View>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[3] }}>
              {categories.data?.map((cat) => <CategoryTile key={cat.id} category={cat} />)}
            </View>
          )}
        </View>

        {/* Servicios frecuentes — mezcla de oficios, sin repetir títulos */}
        <FeaturedServices comunaId={comuna.id} ready={comuna.ready} />

        <Text variant="caption" tone="muted">
          Pago con Webpay retenido en custodia hasta tu firma de conformidad.
        </Text>
      </ScrollView>
    </View>
  );
}

function FeaturedServices({ comunaId, ready }: { comunaId: string | null; ready: boolean }) {
  const router = useRouter();
  const featured = useFeaturedServices(comunaId, ready);
  return (
    <View style={{ gap: space[3] }}>
      <SectionHeader title="Servicios frecuentes" />
      {featured.isPending ? (
        <Skeleton w="100%" h={150} />
      ) : featured.data?.length === 0 ? (
        <Text variant="bodySm" tone="muted">
          Aún no hay maestros en esta comuna. Prueba con «Todas las comunas».
        </Text>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space[3], paddingRight: space[1] }}
        >
          {featured.data?.map((s) => (
            <ServiceCard
              key={s.id}
              service={s}
              icon={s.categoryIcon === "zap" ? "zap" : "wrench"}
              onPress={() => router.push({ pathname: "/category/[slug]", params: { slug: s.categorySlug } })}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}
