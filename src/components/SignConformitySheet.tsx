/**
 * Hoja inferior que confirma la firma de conformidad. El pago se informa
 * aparte y sólo después de que el backend confirme su estado.
 */

import React from "react";
import { View } from "react-native";
import { Check } from "lucide-react-native";
import { Alert as VAlert, BottomSheet, Button, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";

export function SignConformitySheet({
  visible,
  providerName,
  pending,
  error,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  providerName: string;
  pending: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const c = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Firmar la conformidad">
      <View style={{ gap: space[3] }}>
        <Text variant="bodySm" tone="muted">
          {`Registrarás la conformidad del servicio de ${providerName}. El estado del pago se actualizará por separado según la respuesta del backend.`}
        </Text>
        {error ? <VAlert tone="warning" title="No se pudo confirmar">{error}</VAlert> : null}
        <Button variant="primary" size="lg" loading={pending} onPress={onConfirm}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
            {!pending ? <Check size={18} color={c.primaryForeground} strokeWidth={2} /> : null}
            <Text variant="body" style={{ color: c.primaryForeground, fontFamily: "Inter-Bold" }}>
              {pending ? "Guardando…" : "Confirmar conformidad"}
            </Text>
          </View>
        </Button>
        <Button variant="outline" size="md" onPress={onClose}>
          Todavía no
        </Button>
      </View>
    </BottomSheet>
  );
}
