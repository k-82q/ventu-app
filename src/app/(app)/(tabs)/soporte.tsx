/**
 * Soporte: casos asociados a una contratación, con mensajes asíncronos.
 * El MVP no incluye chat en tiempo real (00-diseno-aprobado.md).
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert as VAlert, Button, Card, Divider, Skeleton, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SupportCaseSheet } from "@/components/SupportCaseSheet";
import { useRefreshSupportCasesOnFocus, useSupportCases, type SupportCaseSummary } from "@/features/support/queries";
import { caseCategoryLabel, caseStatusLabel } from "@/features/support/labels";

export default function Soporte() {
  const { bookingId } = useLocalSearchParams<{ bookingId?: string }>();
  const router = useRouter();
  const c = useTheme();
  const [sheet, setSheet] = React.useState(Boolean(bookingId));
  const cases = useSupportCases();
  useRefreshSupportCasesOnFocus();

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Soporte" />

      <ScrollView contentContainerStyle={{ padding: space[4], gap: space[3] }}>
        {cases.isPending ? <><Skeleton w="100%" h={112} /><Skeleton w="100%" h={112} /></> : cases.isError ? <Card style={{ gap: space[2] }}><VAlert tone="destructive" title="No pudimos cargar tus casos">Revisa tu conexión y vuelve a intentarlo.</VAlert><Button variant="outline" onPress={() => void cases.refetch()}>Reintentar</Button></Card> : cases.data?.length ? cases.data.map((item) => <CaseSummaryCard key={item.caseId} item={item} onPress={() => router.push({ pathname: "/caso/[id]", params: { id: item.caseId } })} />) : <Card style={{ gap: space[1] }}><Text variant="title">Aún no tienes casos</Text><Text variant="bodySm" tone="muted">Si necesitas ayuda con una contratación, abre un caso desde su reserva.</Text>{!bookingId ? <Button variant="outline" onPress={() => router.push("/reservas")}>Ver reservas</Button> : null}</Card>}
        <Text variant="caption" tone="muted">
          Las evidencias son privadas y solo las pueden consultar los participantes autorizados.
        </Text>
      </ScrollView>
      {bookingId ? <SupportCaseSheet visible={sheet} bookingId={bookingId} onClose={() => setSheet(false)} onCreated={(caseId) => router.replace({ pathname: "/caso/[id]", params: { id: caseId } })} /> : null}
    </View>
  );
}

function CaseSummaryCard({ item, onPress }: { item: SupportCaseSummary; onPress: () => void }) {
  return <Card onPress={onPress} style={{ gap: space[2] }}><View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[2] }}><Text variant="title" style={{ flex: 1 }}>{caseCategoryLabel(item.category)}</Text><StatusBadge>{caseStatusLabel(item.status)}</StatusBadge></View><Divider /><Text variant="caption" tone="muted">{new Date(item.createdAt).toLocaleDateString("es-CL")}</Text><Text variant="bodySm" numberOfLines={2}>{item.description}</Text></Card>;
}
