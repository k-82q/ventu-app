/**
 * Perfil del modo maestro: identidad, estado de onboarding financiero
 * y regreso al modo cliente (cuenta única con modo proveedor).
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronRight, LogOut } from "lucide-react-native";
import { Alert as VAlert, Avatar, Card, Credential, Divider, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { MaestroHeader } from "@/components/MaestroHeader";
import { useAuth } from "@/providers/AuthProvider";
import { useUserProfile } from "@/features/account/queries";
import { useProviderProfile } from "@/features/catalog/queries";
import { useProviderOnboarding } from "@/features/maestro/queries";
import { runSignOut } from "@/features/auth/sign-out";
import type { AuthErrorCopy } from "@/features/auth/messages";

const ROWS = [
  { label: "Servicios publicados", href: "/maestro/servicios" },
  { label: "Disponibilidad", href: "/maestro/disponibilidad" },
  { label: "Datos bancarios", href: "/maestro/datos-bancarios" },
  { label: "Documentos legales", href: "/cuenta/documentos" },
] as const;

export default function PerfilMaestro() {
  const c = useTheme();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const profile = useUserProfile();
  const provider = useProviderProfile(user?.id ?? "");
  const onboarding = useProviderOnboarding();
  const providerData = provider.data;
  const onboardingLabel = onboarding.data?.status === "complete" ? "Completo" : "Pendiente";
  const [leaving, setLeaving] = React.useState(false);
  const [signOutError, setSignOutError] = React.useState<AuthErrorCopy | null>(null);
  const onSignOut = () => {
    setSignOutError(null);
    void runSignOut({ signOut, setLeaving, onError: setSignOutError });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <MaestroHeader title="Perfil" />

      <ScrollView contentContainerStyle={{ padding: space[4], gap: space[3] }}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: space[3], padding: space[3] }}>
          <Avatar initials={profile.data?.initials ?? providerData?.initials ?? ""} size={52} />
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <Text variant="title">{profile.data?.name ?? "Tu perfil"}</Text>
            <Text variant="bodySm" tone="muted">
              {[providerData?.trade, profile.data?.comuna].filter(Boolean).join(" · ") || "Información del proveedor"}
            </Text>
            {providerData?.credential ? <Credential>{providerData.credential}</Credential> : null}
          </View>
        </Card>

        <Card style={{ gap: space[2], padding: space[3] }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text variant="bodySm" style={{ fontFamily: "Inter-Bold" }}>Onboarding financiero</Text>
            <StatusBadge tone={onboarding.data?.status === "complete" ? "success" : "neutral"}>{onboardingLabel}</StatusBadge>
          </View>
          <Text variant="bodySm" tone="muted">
            {onboarding.data?.status === "complete"
              ? "La configuración del proveedor está completa. Los estados de pago se muestran sólo cuando el backend confirma la operación."
              : "Completa la información solicitada para habilitar las funciones disponibles del proveedor."}
          </Text>
        </Card>

        <Card style={{ padding: 0 }}>
          {ROWS.map(({ label, href }, i) => (
            <React.Fragment key={label}>
              {i > 0 && <Divider />}
              <Pressable
                onPress={() => router.push(href)}
                accessibilityRole="button"
                accessibilityLabel={label}
                style={({ pressed }) => ({
                  minHeight: layout.touchMin + 4,
                  paddingHorizontal: space[4],
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: pressed ? c.muted : "transparent",
                })}
              >
                <Text variant="body">{label}</Text>
                <ChevronRight size={18} color={c.mutedForeground} strokeWidth={2} />
              </Pressable>
            </React.Fragment>
          ))}
        </Card>

        <Pressable
          onPress={() => router.replace("/")}
          accessibilityRole="button"
          style={({ pressed }) => ({
            height: layout.touchMin + 4,
            borderRadius: radius.control,
            borderWidth: 1,
            borderColor: c.input,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: pressed ? c.muted : "transparent",
          })}
        >
          <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>Volver al modo cliente</Text>
        </Pressable>

        {signOutError ? <VAlert tone="destructive" title={signOutError.title}>{signOutError.body}</VAlert> : null}
        <Pressable
          onPress={onSignOut}
          disabled={leaving}
          accessibilityRole="button"
          accessibilityState={{ disabled: leaving, busy: leaving }}
          style={({ pressed }) => ({
            height: layout.touchMin + 4,
            borderRadius: radius.control,
            borderWidth: 1,
            borderColor: c.input,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: space[2],
            opacity: leaving ? 0.55 : 1,
            backgroundColor: pressed ? c.muted : "transparent",
          })}
        >
          <LogOut size={18} color={c.foreground} strokeWidth={2} />
          <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>{leaving ? "Cerrando sesión…" : "Cerrar sesión"}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
