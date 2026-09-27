/**
 * Hoja inferior que confirma la firma de conformidad antes de liberar
 * el pago: es el comando financiero sensible y no se puede deshacer.
 */

import React from "react";
import { View } from "react-native";
import { Check } from "lucide-react-native";
import { BottomSheet, Button, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";

export function SignConformitySheet({
  visible,
  amountClp,
  providerName,
  pending,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  amountClp: number;
  providerName: string;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const c = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Firmar la conformidad">
      <View style={{ gap: space[3] }}>
        <Text variant="bodySm" tone="muted">
          {`Liberaremos $${amountClp.toLocaleString("es-CL")} CLP a ${providerName}. Solo hazlo si el trabajo quedó conforme; después no se puede deshacer.`}
        </Text>
        <Button variant="primary" size="lg" loading={pending} onPress={onConfirm}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
            {!pending ? <Check size={18} color={c.primaryForeground} strokeWidth={2} /> : null}
            <Text variant="body" style={{ color: c.primaryForeground, fontFamily: "Inter-Bold" }}>
              {pending ? "Liberando…" : "Confirmo, liberar el pago"}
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
