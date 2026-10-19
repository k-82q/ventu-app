/** Texto completo de un documento legal publicado (OBS-96). */

import React from "react";
import { BottomSheet, Text } from "@/theme/components.native";
import type { LegalDocument } from "@/api/client";

export function LegalDocumentSheet({
  document,
  onClose,
}: {
  document: LegalDocument | null;
  onClose: () => void;
}) {
  return (
    <BottomSheet visible={!!document} onClose={onClose} title={document?.title ?? ""}>
      <Text variant="bodySm" tone="muted">{document?.content}</Text>
    </BottomSheet>
  );
}
