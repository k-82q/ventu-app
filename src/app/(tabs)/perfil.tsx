/**
 * Perfil del cliente. Auth real (Supabase + SecureStore) llega en la
 * fase de scaffolding de sesión; por ahora estructura y navegación.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight, Moon, Smartphone, Sun, Wrench } from "lucide-react-native";
import { Avatar, Card, Divider, SectionHeader, Skeleton, Text } from "@/theme/components.native";
import { elevation, useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { useThemePreference, type ThemePreference } from "@/theme/theme-preference";
import { useUserProfile } from "@/features/account/queries";

const ROWS: { label: string; href: Href }[] = [
  { label: "Datos personales", href: "/cuenta/datos-personales" },
  { label: "Direcciones", href: "/cuenta/direcciones" },
  { label: "Medios de pago", href: "/cuenta/metodos-pago" },
  { label: "Notificaciones", href: "/cuenta/notificaciones" },
  { label: "Documentos legales", href: "/cuenta/documentos" },
];

export default function Perfil() {
  const c = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const profile = useUserProfile();
  const p = profile.data;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View
        style={{
          paddingTop: Math.max(insets.top, space[4]) + space[1],
          paddingHorizontal: space[4],
          paddingBottom: space[3],
          backgroundColor: c.card,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
        }}
      >
        <Text variant="headline" accessibilityRole="header">Perfil</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: space[4], gap: space[3] }}>
        {p ? (
          <Card style={{ flexDirection: "row", alignItems: "center", gap: space[3], padding: space[3] }}>
            <Avatar initials={p.initials} size={52} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text variant="title">{p.name}</Text>
              <Text variant="bodySm" tone="muted">{p.comuna} · {p.memberSince}</Text>
            </View>
          </Card>
        ) : (
          <Skeleton w="100%" h={76} />
        )}

        <View style={{ gap: space[2] }}>
          <SectionHeader title="Apariencia" />
          <AppearanceControl />
        </View>

        <Card style={{ padding: 0 }}>
          {ROWS.map((row, i) => (
            <React.Fragment key={row.label}>
              {i > 0 && <Divider />}
              <Pressable
                onPress={() => router.push(row.href)}
                accessibilityRole="button"
                style={({ pressed }) => ({
                  minHeight: layout.touchMin + 4,
                  paddingHorizontal: space[4],
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: pressed ? c.muted : "transparent",
                })}
              >
                <Text variant="body">{row.label}</Text>
                <ChevronRight size={18} color={c.mutedForeground} strokeWidth={2} />
              </Pressable>
            </React.Fragment>
          ))}
        </Card>

        <Pressable
          onPress={() => router.replace("/(maestro)/agenda")}
          accessibilityRole="button"
          style={({ pressed }) => ({
            height: layout.touchMin + 4,
            borderRadius: radius.control,
            borderWidth: 1,
            borderColor: c.input,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: space[2],
            backgroundColor: pressed ? c.muted : "transparent",
          })}
        >
          <Wrench size={18} color={c.foreground} strokeWidth={2} />
          <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>Modo maestro</Text>
        </Pressable>

        <Text variant="caption" tone="muted">
          Ventu · Santiago RM · Versión 1.0.0
        </Text>
      </ScrollView>
    </View>
  );
}

/** Selector de tema: Auto sigue al sistema; Claro / Oscuro lo fuerzan.
    Segmentos sobre un riel muted; el activo gana superficie y sombra. */
const APPEARANCE_OPTIONS: { key: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { key: "system", label: "Auto", Icon: Smartphone },
  { key: "light", label: "Claro", Icon: Sun },
  { key: "dark", label: "Oscuro", Icon: Moon },
];

function AppearanceControl() {
  const c = useTheme();
  const { preference, setPreference } = useThemePreference();

  return (
    <View
      style={{
        flexDirection: "row",
        gap: space[1],
        padding: space[1],
        backgroundColor: c.muted,
        borderRadius: radius.control,
      }}
    >
      {APPEARANCE_OPTIONS.map(({ key, label, Icon }) => {
        const on = preference === key;
        return (
          <Pressable
            key={key}
            onPress={() => setPreference(key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`Tema ${label}`}
            style={[
              {
                flex: 1,
                minHeight: 40,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                borderRadius: radius.control - 2,
                backgroundColor: on ? c.card : "transparent",
              },
              on ? elevation.surface : null,
            ]}
          >
            <Icon size={16} color={on ? c.foreground : c.mutedForeground} strokeWidth={2.5} />
            <Text
              variant="bodySm"
              style={{
                color: on ? c.foreground : c.mutedForeground,
                fontFamily: on ? "Inter-Bold" : "Inter-Regular",
              }}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
