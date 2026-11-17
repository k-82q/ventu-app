/**
 * Perfil del cliente: datos de cuenta, apariencia, acceso al modo
 * maestro (solo cuentas proveedoras) y cierre de sesión. Los datos del
 * perfil aún vienen del mock (OBS-31); roles y sesión ya son reales.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight, LogOut, Moon, Smartphone, Sun, Wrench } from "lucide-react-native";
import { Alert as VAlert, Avatar, Card, Divider, SectionHeader, Skeleton, Text } from "@/theme/components.native";
import { elevation, useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { useThemePreference, type ThemePreference } from "@/theme/theme-preference";
import { useUserProfile, useUserRoles } from "@/features/account/queries";
import { useAuth } from "@/providers/AuthProvider";
import { runSignOut } from "@/features/auth/sign-out";
import type { AuthErrorCopy } from "@/features/auth/messages";

const ROWS: { label: string; href: Href }[] = [
  { label: "Datos personales", href: "/cuenta/datos-personales" },
  { label: "Seguridad", href: "/cuenta/seguridad" },
  { label: "Direcciones", href: "/cuenta/direcciones" },
  { label: "Medios de pago", href: "/cuenta/metodos-pago" },
  { label: "Notificaciones", href: "/cuenta/notificaciones" },
  { label: "Documentos legales", href: "/cuenta/documentos" },
];

export default function Perfil() {
  const c = useTheme();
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

        <AccountLinks />

        <AccountActions />

        <Text variant="caption" tone="muted">
          Ventu · Santiago RM · Versión 1.0.0
        </Text>
      </ScrollView>
    </View>
  );
}

function AccountLinks() {
  const c = useTheme();
  const router = useRouter();
  return (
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

/** Modo maestro (solo si la cuenta es proveedora, req. 5.2) y logout
    (req. 4.1): la sesión pasa a null y el grupo (app) redirige al login. */
function AccountActions() {
  const router = useRouter();
  const roles = useUserRoles();
  const { signOut } = useAuth();
  const [leaving, setLeaving] = React.useState(false);
  const [signOutError, setSignOutError] = React.useState<AuthErrorCopy | null>(null);

  const onSignOut = () => {
    setSignOutError(null);
    void runSignOut({ signOut, setLeaving, onError: setSignOutError });
  };

  return (
    <View style={{ gap: space[2] }}>
      {roles.data?.isProvider ? (
        <OutlineAction icon={Wrench} label="Modo maestro" onPress={() => router.replace("/agenda")} />
      ) : null}
      {signOutError ? <VAlert tone="destructive" title={signOutError.title}>{signOutError.body}</VAlert> : null}
      <OutlineAction icon={LogOut} label={leaving ? "Cerrando sesión…" : "Cerrar sesión"} disabled={leaving} onPress={onSignOut} />
    </View>
  );
}

function OutlineAction({
  icon: Icon,
  label,
  disabled,
  onPress,
}: {
  icon: typeof Wrench;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!disabled }}
      style={({ pressed }) => ({
        height: layout.touchMin + 4,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: c.input,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: space[2],
        opacity: disabled ? 0.55 : 1,
        backgroundColor: pressed ? c.muted : "transparent",
      })}
    >
      <Icon size={18} color={c.foreground} strokeWidth={2} />
      <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>{label}</Text>
    </Pressable>
  );
}
