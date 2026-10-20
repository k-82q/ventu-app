/**
 * Ingresos del maestro: mes, custodia y movimientos. Los numerales van
 * contenidos (20pt) y tabulares para caber en la tarjeta más angosta.
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { Alert as VAlert, Card, SectionHeader, Skeleton, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { MaestroHeader } from "@/components/MaestroHeader";
import { ProviderOnboardingCard } from "@/components/ProviderOnboardingCard";
import { useEarnings, useProviderOnboarding } from "@/features/maestro/queries";

export default function Ingresos() {
  const c = useTheme();
  const earnings = useEarnings();
  const onboarding = useProviderOnboarding();
  const e = earnings.data;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <MaestroHeader title="Ingresos" subtitle={e?.monthLabel} />

      <ScrollView contentContainerStyle={{ padding: space[4], gap: space[4] }}>
        {onboarding.data ? <ProviderOnboardingCard onboarding={onboarding.data} /> : <Skeleton w="100%" h={120} />}

        {!e ? (
          <>
            <Skeleton w="100%" h={80} />
            <Skeleton w="100%" h={200} />
          </>
        ) : (
          <>
            <View style={{ flexDirection: "row", gap: space[2] }}>
              <Card style={{ flex: 1, padding: space[3], gap: 2 }}>
                <Text variant="label" tone="muted" style={{ fontSize: 10 }}>Ingresos del mes</Text>
                <Text variant="numeral" style={{ fontSize: 20 }} maxFontSizeMultiplier={1.2}>
                  ${e.monthTotalClp.toLocaleString("es-CL")}
                </Text>
                <Text variant="caption" tone="muted">{e.monthDelta}</Text>
              </Card>
              <Card style={{ flex: 1, padding: space[3], gap: 2 }}>
                <Text variant="label" tone="muted" style={{ fontSize: 10 }}>En custodia</Text>
                <Text variant="numeral" style={{ fontSize: 20 }} maxFontSizeMultiplier={1.2}>
                  ${e.heldClp.toLocaleString("es-CL")}
                </Text>
                <Text variant="caption" tone="muted">{e.heldNote}</Text>
              </Card>
            </View>

            <View style={{ gap: space[2] }}>
              <SectionHeader title="Movimientos" />
              <Card style={{ padding: 0 }}>
                {e.movements.map((m, i) => (
                  <View
                    key={m.id}
                    style={{
                      padding: space[3],
                      borderBottomWidth: i < e.movements.length - 1 ? 1 : 0,
                      borderBottomColor: c.border,
                      flexDirection: "row",
                      alignItems: "flex-start",
                      gap: space[3],
                    }}
                  >
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>{m.clientName}</Text>
                      <Text variant="caption" tone="muted">
                        {m.serviceName} · {m.dateLabel}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <Text variant="body" style={{ fontFamily: "Inter-Bold", fontVariant: ["tabular-nums"] }}>
                        ${m.amountClp.toLocaleString("es-CL")}
                      </Text>
                      <StatusBadge tone={m.released ? "success" : "neutral"}>
                        {m.released ? "Liberado" : "Pendiente de firma"}
                      </StatusBadge>
                    </View>
                  </View>
                ))}
              </Card>
            </View>

            <VAlert tone="neutral" title="Próxima transferencia">
              {e.payoutNote}
            </VAlert>
          </>
        )}
      </ScrollView>
    </View>
  );
}
