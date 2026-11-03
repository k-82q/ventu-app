/**
 * Documentos legales del cliente: los publicados en `legal_documents`
 * (los mismos que acepta al registrarse). El texto se lee en un sheet.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight, FileText } from "lucide-react-native";
import { Button, Card, Divider, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { LegalDocumentSheet } from "@/components/LegalDocumentSheet";
import { useLegalDocuments } from "@/features/auth/use-legal-documents";
import type { LegalDocument } from "@/api/client";

export default function Documentos() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const docs = useLegalDocuments();
  const [reading, setReading] = React.useState<LegalDocument | null>(null);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Documentos legales" />

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[3] }}>
        {docs.isPending ? (
          <Skeleton w="100%" h={200} />
        ) : docs.isError ? (
          <Card style={{ gap: space[2] }}>
            <Text variant="title">No pudimos cargar los documentos</Text>
            <Text variant="bodySm" tone="muted">Revisa tu conexión e inténtalo nuevamente.</Text>
            <Button size="sm" variant="outline" onPress={() => docs.refetch()}>Reintentar</Button>
          </Card>
        ) : docs.data?.length === 0 ? (
          <Text variant="bodySm" tone="muted">Aún no hay documentos publicados.</Text>
        ) : (
          <Card style={{ padding: 0 }}>
            {docs.data.map((doc, i) => (
              <React.Fragment key={`${doc.slug}@${doc.version}`}>
                {i > 0 && <Divider />}
                <DocRow doc={doc} onPress={() => setReading(doc)} />
              </React.Fragment>
            ))}
          </Card>
        )}

        <Text variant="caption" tone="muted">
          Ventu · Santiago RM · Versión 1.0.0 · SEC y SII vigentes.
        </Text>
      </ScrollView>

      <LegalDocumentSheet document={reading} onClose={() => setReading(null)} />
    </View>
  );
}

function DocRow({ doc, onPress }: { doc: LegalDocument; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={doc.title}
      style={({ pressed }) => ({
        minHeight: layout.touchMin + 8,
        paddingHorizontal: space[3],
        paddingVertical: space[3],
        flexDirection: "row",
        alignItems: "center",
        gap: space[3],
        backgroundColor: pressed ? c.muted : "transparent",
      })}
    >
      <FileText size={18} color={c.mutedForeground} strokeWidth={2} />
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>{doc.title}</Text>
        <Text variant="caption" tone="muted">Versión {doc.version}</Text>
      </View>
      <ChevronRight size={18} color={c.mutedForeground} strokeWidth={2} />
    </Pressable>
  );
}
