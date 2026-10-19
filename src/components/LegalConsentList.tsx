/**
 * Consentimiento legal versionado (OBS-96): un switch por documento
 * publicado, con su texto completo disponible antes de aceptar. El alta
 * solo puede enviarse cuando todos están marcados — la validación real
 * (que la versión siga vigente) la hace el backend, esto es solo UX.
 */

import React from "react";
import { Pressable, Switch, View } from "react-native";
import { Alert as VAlert, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import type { LegalDocument } from "@/api/client";
import { LegalDocumentSheet } from "./LegalDocumentSheet";

export function LegalConsentList({
  documents,
  isPending,
  isError,
  accepted,
  onToggle,
}: {
  documents: LegalDocument[] | undefined;
  isPending: boolean;
  isError: boolean;
  accepted: Record<string, boolean>;
  onToggle: (slug: string) => void;
}) {
  const c = useTheme();
  const [reading, setReading] = React.useState<LegalDocument | null>(null);

  if (isPending) return <Text variant="caption" tone="muted">Cargando términos…</Text>;
  if (isError) {
    return (
      <VAlert tone="destructive" title="No pudimos cargar los términos">
        Revisa tu conexión y vuelve a intentarlo.
      </VAlert>
    );
  }
  if (!documents?.length) {
    return (
      <VAlert tone="warning" title="Aún no hay términos publicados">
        No podemos crear cuentas hasta que se publique al menos un documento legal.
      </VAlert>
    );
  }

  return (
    <View style={{ gap: space[2] }}>
      {documents.map((doc) => (
        <View key={doc.slug} style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
          <Switch
            value={!!accepted[doc.slug]}
            onValueChange={() => onToggle(doc.slug)}
            accessibilityLabel={`Acepto ${doc.title}`}
          />
          <Pressable onPress={() => setReading(doc)} style={{ flex: 1, minWidth: 0 }}>
            <Text variant="bodySm">
              Acepto <Text variant="bodySm" style={{ color: c.primary, textDecorationLine: "underline" }}>{doc.title}</Text>
            </Text>
          </Pressable>
        </View>
      ))}
      <LegalDocumentSheet document={reading} onClose={() => setReading(null)} />
    </View>
  );
}
