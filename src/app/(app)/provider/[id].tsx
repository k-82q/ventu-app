/**
 * 3 · Perfil del maestro — el detalle que justifica la reserva:
 * credencial verificada, oficios con precio y trabajos publicados.
 * Los marcos de trabajo van vacíos a propósito si no hay fotografía.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, ShieldCheck } from "lucide-react-native";
import {
  Avatar,
  Card,
  Credential,
  Price,
  SectionHeader,
  Skeleton,
  StatusBadge,
  Text,
} from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { useProviderAvailability, useProviderProfile } from "@/features/catalog/queries";
import { getSelectedProviderService } from "@/features/catalog/service-selection";

export default function PerfilMaestro() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const profile = useProviderProfile(id);
  const p = profile.data;
  const availability = useProviderAvailability(id, p?.availabilityServiceId);
  const availabilityState = availability.data?.state ?? p?.availabilityState ?? "loading";
  const nextSlot = availability.data?.nextSlot ?? p?.nextSlot;
  const [selectedServiceIdState, setSelectedServiceId] = React.useState<string>();
  const selectedServiceId = selectedServiceIdState;
  const selectedService = getSelectedProviderService(p?.services ?? [], selectedServiceId);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {/* Cabecera */}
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
        <Text variant="title" accessibilityRole="header">Perfil del maestro</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: space[2], gap: space[4] }}>
        {p ? (
          <>
            {/* Identidad */}
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 14 }}>
              <Avatar initials={p.initials} size={64} />
              <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                <Text variant="headline" style={{ fontSize: 22 }}>{p.name}</Text>
                <Text variant="bodySm" tone="muted">
                  {p.trade} · {p.comuna} ·{" "}
                  {p.rating.toLocaleString("es-CL", { minimumFractionDigits: 1 })} ({p.reviewCount})
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  {p.credential ? <Credential>{p.credential}</Credential> : null}
                  {availabilityState === "available" && nextSlot?.today ? <StatusBadge tone="success">Disponible hoy</StatusBadge> : null}
                  {availabilityState === "loading" ? <StatusBadge>Consultando</StatusBadge> : null}
                  {availabilityState === "empty" ? <StatusBadge>Sin horarios</StatusBadge> : null}
                  {availabilityState === "error" ? <StatusBadge tone="warning">No consultable</StatusBadge> : null}
                </View>
              </View>
            </View>

            {p.credential ? (
              <Card style={{ gap: space[2] + 2, padding: space[3] + 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
                  <ShieldCheck size={18} color={c.primarySubtleForeground} strokeWidth={2} />
                  <Text variant="bodySm" style={{ fontFamily: "Inter-Bold" }}>Credencial verificada</Text>
                </View>
                <Text variant="bodySm" tone="muted">{p.credentialNote}</Text>
              </Card>
            ) : (
              <Card style={{ gap: space[2], padding: space[3] + 2 }}>
                <Text variant="bodySm" style={{ fontFamily: "Inter-Bold" }}>Credencial no verificada</Text>
                <Text variant="bodySm" tone="muted">{p.credentialNote}</Text>
              </Card>
            )}

            {/* Cifras */}
            <View style={{ flexDirection: "row", gap: space[2] }}>
              {(
                [
                  ["Servicios", String(p.stats.services)],
                  ["Años de oficio", String(p.stats.yearsActive)],
                  ["Puntualidad", p.stats.punctuality],
                ] as const
              ).map(([label, value]) => (
                <Card key={label} style={{ flex: 1, padding: space[3], gap: 2 }}>
                  <Text
                    variant="label"
                    tone="muted"
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                    style={{ fontSize: 10, letterSpacing: 1 }}
                  >
                    {label}
                  </Text>
                  <Text variant="numeral" style={{ fontSize: 20 }} maxFontSizeMultiplier={1.2}>{value}</Text>
                </Card>
              ))}
            </View>

            {/* Servicios y precios */}
            <View style={{ gap: space[2] }}>
              <SectionHeader title="Servicios y precios" />
              <Card style={{ padding: 0 }}>
                {p.services.map((s, i) => (
                  <Pressable
                    key={s.id}
                    onPress={() => setSelectedServiceId(s.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: selectedServiceId === s.id }}
                    style={{
                      padding: space[3],
                      borderBottomWidth: i < p.services.length - 1 ? 1 : 0,
                      borderBottomColor: c.border,
                      flexDirection: "row",
                      alignItems: "flex-start",
                      gap: space[3],
                      backgroundColor: selectedServiceId === s.id ? c.primarySubtle : c.card,
                    }}
                  >
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>{s.name}</Text>
                      <Text variant="caption" tone="muted">{s.note}</Text>
                    </View>
                    <Price value={s.priceClp} size={17} />
                  </Pressable>
                ))}
              </Card>
            </View>

            {/* Trabajos publicados */}
            <View style={{ gap: space[2] }}>
              <SectionHeader title="Trabajos publicados" />
              <View style={{ flexDirection: "row", gap: space[2] }}>
                {[0, 1, 2].map((i) => (
                  <View
                    key={i}
                    style={{
                      flex: 1,
                      aspectRatio: 1,
                      borderRadius: radius.card,
                      backgroundColor: c.muted,
                      borderWidth: 1,
                      borderStyle: "dashed",
                      borderColor: c.input,
                      alignItems: "center",
                      justifyContent: "center",
                      padding: space[2],
                    }}
                  >
                    <Text variant="caption" tone="muted" style={{ textAlign: "center" }}>
                      Falta la foto del trabajo
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Evaluaciones */}
            {p.reviews.length > 0 && (
              <View style={{ gap: space[2] }}>
                <SectionHeader title="Evaluaciones recientes" />
                {p.reviews.map((r) => (
                  <Card key={r.author} style={{ gap: space[2] }}>
                    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
                      <Text variant="bodySm" style={{ fontFamily: "Inter-Bold", fontVariant: ["tabular-nums"] }}>
                        {r.rating.toLocaleString("es-CL", { minimumFractionDigits: 1 })}
                      </Text>
                      <Text variant="caption" tone="muted">· {r.author} · {r.period}</Text>
                    </View>
                    <Text variant="bodySm">{r.body}</Text>
                  </Card>
                ))}
              </View>
            )}
          </>
        ) : (
          <View style={{ gap: space[3] }}>
            <Skeleton w="60%" h={24} />
            <Skeleton w="100%" h={90} />
            <Skeleton w="100%" h={180} />
          </View>
        )}
      </ScrollView>

      {/* CTA fija */}
      <View
        style={{
          backgroundColor: c.card,
          borderTopWidth: 1,
          borderTopColor: c.border,
          paddingHorizontal: space[4],
          paddingTop: space[3],
          paddingBottom: insets.bottom + space[2],
          flexDirection: "row",
          alignItems: "center",
          gap: space[3],
        }}
      >
        <View style={{ gap: 1 }}>
          <Text variant="label" tone="muted" style={{ fontSize: 10 }}>{selectedService ? "Servicio seleccionado" : "Selecciona un servicio"}</Text>
          <Price value={selectedService?.priceClp ?? 0} size={20} />
        </View>
        <Pressable
          onPress={() => selectedServiceId && router.push({ pathname: "/booking/[providerId]", params: { providerId: id, serviceId: selectedServiceId } })}
          accessibilityRole="button"
          disabled={!p || !selectedServiceId}
          style={({ pressed }) => ({
            flex: 1,
            height: 52,
            borderRadius: radius.control,
            backgroundColor: pressed ? c.primaryActive : c.primary,
            alignItems: "center",
            justifyContent: "center",
            opacity: p ? 1 : 0.55,
          })}
        >
          <Text variant="body" style={{ color: c.primaryForeground, fontFamily: "Inter-Bold" }}>
            {selectedServiceId ? `Reservar ${nextSlot?.label ?? ""}` : "Selecciona un servicio"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
