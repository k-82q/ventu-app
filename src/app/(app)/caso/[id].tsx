import React from "react";
import { Linking, ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Alert as VAlert, Button, Card, Divider, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useSupportEvidenceUrl, useSupportCase, useRefreshSupportCaseOnForeground, type SupportCase } from "@/features/support/queries";

const STATUS_LABEL: Record<string, string> = {
  open: "Abierto",
  awaiting_user: "Esperando información",
  awaiting_provider: "Esperando al proveedor",
  under_review: "En revisión",
  resolved: "Resuelto",
  closed: "Cerrado",
};

export default function CasoDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useSupportCase(id);
  useRefreshSupportCaseOnForeground(id);
  const c = useTheme();

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Detalle del caso" />
      <ScrollView contentContainerStyle={{ padding: space[4], gap: space[3] }}>
        {query.isPending ? <LoadingCase /> : query.isError ? <VAlert tone="destructive" title="No pudimos cargar el caso">Revisa tu conexión y vuelve a intentarlo.</VAlert> : query.data ? <CaseBody data={query.data} /> : <VAlert tone="neutral" title="Caso no encontrado">Puede que ya no esté disponible para tu sesión.</VAlert>}
        {query.isError ? <Button variant="outline" onPress={() => void query.refetch()}>Reintentar</Button> : null}
      </ScrollView>
    </View>
  );
}

function LoadingCase() {
  return <View style={{ gap: space[3] }}><Skeleton w="100%" h={92} /><Skeleton w="100%" h={180} /></View>;
}

function CaseBody({ data }: { data: SupportCase }) {
  const evidence = useSupportEvidenceUrl();
  const [urls, setUrls] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState(false);
  const timeline = [
    ...data.events.map((event) => ({ id: event.eventId, date: event.createdAt, title: event.type, body: "" })),
    ...data.messages.map((message) => ({ id: message.messageId, date: message.createdAt, title: "Mensaje", body: message.body })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const openEvidence = async (attachmentId: string) => {
    try {
      setError(false);
      const url = await evidence.mutateAsync({ caseId: data.caseId, attachmentId });
      setUrls((current) => ({ ...current, [attachmentId]: url }));
      await Linking.openURL(url);
    } catch {
      setError(true);
    }
  };

  return (
    <>
      <Card style={{ gap: space[2] }}>
        <Text variant="title">{STATUS_LABEL[data.status] ?? data.status}</Text>
        <Text variant="bodySm" tone="muted">{data.category} · {new Date(data.createdAt).toLocaleDateString("es-CL")}</Text>
        <Text variant="body">{data.description}</Text>
        {data.payoutHold ? <Text variant="caption" tone="warning">El pago permanece retenido mientras revisamos el caso.</Text> : null}
      </Card>
      <Card style={{ gap: space[2] }}>
        <Text variant="title">Seguimiento</Text>
        {timeline.length ? timeline.map((item) => <View key={item.id} style={{ gap: space[1] }}><Text variant="bodySm" style={{ fontFamily: "Inter-Bold" }}>{item.title}</Text><Text variant="caption" tone="muted">{new Date(item.date).toLocaleString("es-CL")}</Text>{item.body ? <Text variant="bodySm">{item.body}</Text> : null}<Divider /></View>) : <Text variant="bodySm" tone="muted">Aún no hay actualizaciones.</Text>}
      </Card>
      {data.attachments.length ? <Card style={{ gap: space[2] }}><Text variant="title">Evidencias</Text>{data.attachments.map((attachment) => <Button key={attachment.attachmentId} variant="outline" onPress={() => void openEvidence(attachment.attachmentId)}>{urls[attachment.attachmentId] ? "Abrir evidencia" : "Generar enlace seguro"}</Button>)}{error ? <VAlert tone="destructive" title="No pudimos abrir la evidencia">El enlace pudo expirar. Intenta nuevamente.</VAlert> : null}</Card> : null}
    </>
  );
}
