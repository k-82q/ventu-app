/**
 * Habilitación del maestro para cobrar (OBS-85). Muestra el estado real
 * (`provider_profiles.onboarding_status`/`payout_ready`) y si ya dejó
 * datos bancarios. El retiro real a la cuenta sigue sin flujo seguro de
 * PSP (fuera de esta historia) — el botón lo dice en vez de ocultarse.
 */

import React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Card, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { useToast } from "@/theme/toast";
import { radius, space, layout } from "@/theme/tokens";
import type { ProviderOnboarding } from "@/api/client";

const ONBOARDING_LABEL: Record<ProviderOnboarding["status"], string> = {
  started: "Verificación iniciada",
  docs_pending: "Documentos pendientes",
  complete: "Onboarding completado",
};

export function ProviderOnboardingCard({ onboarding }: { onboarding: ProviderOnboarding }) {
  const c = useTheme();
  const router = useRouter();
  const toast = useToast();
  const payoutEnabled = onboarding.status === "complete" && onboarding.payoutReady;

  return (
    <Card style={{ gap: space[2] + 2, padding: space[3] + 2 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: space[2] }}>
        <Text variant="title">Habilitación para cobrar</Text>
        <StatusBadge tone={payoutEnabled ? "success" : "warning"}>
          {payoutEnabled ? "Habilitado para cobrar" : ONBOARDING_LABEL[onboarding.status]}
        </StatusBadge>
      </View>

      {!payoutEnabled && onboarding.status === "complete" ? (
        <Text variant="bodySm" tone="muted">La habilitación financiera aún requiere confirmación del servidor.</Text>
      ) : null}

      {onboarding.hasBankAccount ? (
        <Text variant="bodySm" tone="muted">Ya dejaste tus datos bancarios.</Text>
      ) : (
        <Pressable
          onPress={() => router.push("/maestro/datos-bancarios")}
          accessibilityRole="button"
          style={({ pressed }) => ({
            minHeight: layout.touchMin,
            borderRadius: radius.control,
            borderWidth: 1,
            borderColor: c.input,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: pressed ? c.muted : "transparent",
          })}
        >
          <Text variant="bodySm" style={{ fontFamily: "Inter-Bold" }}>Agregar datos bancarios</Text>
        </Pressable>
      )}

      <Pressable
        onPress={() => toast("Retirar fondos estará disponible pronto")}
        accessibilityRole="button"
        style={({ pressed }) => ({
          minHeight: layout.touchMin,
          borderRadius: radius.control,
          borderWidth: 1,
          borderStyle: "dashed",
          borderColor: c.input,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: pressed ? c.muted : "transparent",
        })}
      >
        <Text variant="bodySm" tone="muted">Retirar fondos</Text>
      </Pressable>
    </Card>
  );
}
