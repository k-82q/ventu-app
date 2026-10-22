/**
 * Soporte: casos asociados a una contratación, con mensajes asíncronos.
 * El MVP no incluye chat en tiempo real (00-diseno-aprobado.md).
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Button, Card, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SupportCaseSheet } from "@/components/SupportCaseSheet";

export default function Soporte() {
  const { bookingId } = useLocalSearchParams<{ bookingId?: string }>();
  const router = useRouter();
  const c = useTheme();
  const [sheet, setSheet] = React.useState(Boolean(bookingId));

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Soporte" />

      <ScrollView contentContainerStyle={{ padding: space[4], gap: space[3] }}>
        <Card style={{ gap: space[1] }}>
          <Text variant="title">Seguimiento de casos</Text>
          <Text variant="bodySm" tone="muted">
            Después de abrir un caso puedes revisar aquí su estado y actualizaciones desde el detalle.
          </Text>
          {!bookingId ? <Button variant="outline" onPress={() => router.push("/reservas")}>Ver reservas</Button> : null}
        </Card>
        <Text variant="caption" tone="muted">
          Las evidencias son privadas y solo las pueden consultar los participantes autorizados.
        </Text>
      </ScrollView>
      {bookingId ? <SupportCaseSheet visible={sheet} bookingId={bookingId} onClose={() => setSheet(false)} onCreated={(caseId) => router.replace({ pathname: "/caso/[id]", params: { id: caseId } })} /> : null}
    </View>
  );
}
