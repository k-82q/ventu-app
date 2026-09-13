/**
 * 1 · Explorar — portada del cliente.
 * Orden pensado: primero lo tuyo (próxima visita), luego explorar por
 * oficio (cuadrícula, no un carrusel de dos ítems que se ve roto), y
 * al final los servicios más pedidos. Sin repetir las categorías dos
 * veces. La nota de custodia va como texto al pie, una sola vez.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Clock,
  Key,
  MapPin,
  Paintbrush,
  Search,
  Wrench,
  Zap,
} from "lucide-react-native";
import { Card, SectionHeader, Skeleton, StatusBadge, Text, Avatar } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { useToast } from "@/theme/toast";
import { layout, radius, space } from "@/theme/tokens";
import { ServiceCard } from "@/components/ServiceCard";
import { useCategories, useFeaturedServices } from "@/features/catalog/queries";
import { useBookings } from "@/features/booking/queries";
import { useNotifications, useUserProfile } from "@/features/account/queries";
import type { Category } from "@/api/types";

const CAT_ICON = { wrench: Wrench, zap: Zap, key: Key, paintbrush: Paintbrush } as const;

export default function Explorar() {
  const c = useTheme();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const categories = useCategories();
  const featured = useFeaturedServices();
  const bookings = useBookings();
  const profile = useUserProfile();
  const feed = useNotifications();

  const next = bookings.data?.find((b) => b.status === "in_progress" || b.status === "accepted");
  const firstName = profile.data?.name.split(" ")[0];
  const unread = feed.data?.some((n) => n.unread) ?? false;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {/* Cabecera: saludo + comuna + notificaciones + búsqueda */}
      <View
        style={{
          paddingTop: Math.max(insets.top, space[4]) + space[2],
          paddingHorizontal: space[4],
          paddingBottom: space[4],
          backgroundColor: c.card,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
          gap: space[3],
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: space[3] }}>
          <View style={{ gap: 3, flex: 1, minWidth: 0 }}>
            <Text variant="bodySm" tone="muted">
              {firstName ? `Hola, ${firstName}` : "Hola"}
            </Text>
            <Pressable
              onPress={() => toast("Cambiar comuna estará disponible pronto")}
              accessibilityRole="button"
              accessibilityLabel="Cambiar comuna, actual Providencia"
              style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 30 }}
            >
              <MapPin size={20} color={c.primary} strokeWidth={2.5} />
              <Text variant="headline" style={{ fontSize: 24 }}>Providencia</Text>
              <ChevronDown size={18} color={c.mutedForeground} strokeWidth={2} />
            </Pressable>
          </View>
          <Pressable
            onPress={() => router.push("/notificaciones")}
            accessibilityRole="button"
            accessibilityLabel={unread ? "Notificaciones, tienes avisos sin leer" : "Notificaciones"}
            style={{
              width: layout.touchMin,
              height: layout.touchMin,
              borderWidth: 1,
              borderColor: c.border,
              borderRadius: radius.control,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: c.card,
            }}
          >
            <Bell size={20} color={c.foreground} strokeWidth={2} />
            {unread ? (
              <View
                style={{
                  position: "absolute",
                  top: 9,
                  right: 9,
                  width: 9,
                  height: 9,
                  borderRadius: radius.pill,
                  backgroundColor: c.primary,
                  borderWidth: 1.5,
                  borderColor: c.card,
                }}
              />
            ) : null}
          </Pressable>
        </View>

        <Pressable
          onPress={() => toast("La búsqueda estará disponible pronto")}
          accessibilityRole="button"
          accessibilityLabel="Buscar servicios"
          style={{
            height: layout.touchMin,
            borderWidth: 1,
            borderColor: c.input,
            borderRadius: radius.control,
            backgroundColor: c.card,
            flexDirection: "row",
            alignItems: "center",
            gap: space[2],
            paddingHorizontal: space[3],
          }}
        >
          <Search size={18} color={c.mutedForeground} strokeWidth={2} />
          <Text variant="body" tone="muted">Buscar gasfitería, SEC, cerrajería</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: space[6], gap: space[5] }}>
        {/* Próxima visita — el héroe de la portada: es lo único vivo
            y sensible al tiempo. Marco verde y ETA con protagonismo
            cuando el maestro va en ruta; el resto queda callado. */}
        {next ? (
          <View style={{ gap: space[3] }}>
            <SectionHeader title="Tu próxima visita" />
            {(() => {
              const enRuta = next.status === "in_progress";
              return (
                <Card
                  onPress={() => router.push({ pathname: "/reserva/[id]", params: { id: next.id } })}
                  style={{ padding: 0, overflow: "hidden", borderColor: enRuta ? c.primary : c.border }}
                >
                  <View style={{ padding: space[4], flexDirection: "row", alignItems: "center", gap: space[3] }}>
                    <Avatar initials={next.providerInitials} size={52} />
                    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                      <Text variant="title">{next.providerName}</Text>
                      <Text variant="bodySm" tone="muted">{next.trade}</Text>
                    </View>
                    <StatusBadge tone={enRuta ? "success" : "neutral"}>
                      {enRuta ? "En ruta" : "Confirmada"}
                    </StatusBadge>
                  </View>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: space[2],
                      paddingHorizontal: space[4],
                      paddingVertical: space[3],
                      backgroundColor: enRuta ? c.primarySubtle : c.muted,
                    }}
                  >
                    <Clock
                      size={16}
                      color={enRuta ? c.primarySubtleForeground : c.mutedForeground}
                      strokeWidth={2.5}
                    />
                    <Text
                      variant="bodySm"
                      style={{
                        flex: 1,
                        fontFamily: "Inter-Bold",
                        color: enRuta ? c.primarySubtleForeground : c.foreground,
                      }}
                      numberOfLines={1}
                    >
                      {next.etaNote ?? next.slotLabel}
                    </Text>
                    <ChevronRight
                      size={18}
                      color={enRuta ? c.primarySubtleForeground : c.mutedForeground}
                      strokeWidth={2}
                    />
                  </View>
                </Card>
              );
            })()}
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
        <View style={{ gap: space[3] }}>
          <SectionHeader title="Servicios frecuentes" />
          {featured.isPending ? (
            <Skeleton w="100%" h={150} />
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

        <Text variant="caption" tone="muted">
          Pago con Webpay retenido en custodia hasta tu firma de conformidad.
        </Text>
      </ScrollView>
    </View>
  );
}

/** Tarjeta de oficio: icono en tono NEUTRO (no verde) para que la
    portada no sea un monocromo de marca. El verde queda para acciones. */
function CategoryTile({ category }: { category: Category }) {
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
