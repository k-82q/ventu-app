/**
 * Monto de una contratación: en custodia o ya liberado al maestro.
 */

import React from "react";
import { View } from "react-native";
import { ShieldCheck } from "lucide-react-native";
import { Card, Divider, Price, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import type { PaymentStatus } from "@/api/types";

export function CustodyAmountCard({
  amountClp,
  released,
  paymentStatus,
  providerFirstName,
}: {
  amountClp: number;
  released: boolean;
  paymentStatus: PaymentStatus;
  providerFirstName: string;
}) {
  const c = useTheme();
  const title = released ? "Pago liberado"
    : paymentStatus === "not_started" ? "Pago no iniciado"
      : paymentStatus === "pending" ? "Pago en proceso"
        : paymentStatus === "authorized_or_held" || paymentStatus === "paid" ? "Pago retenido"
          : "Estado del pago";
  const note = released
    ? `El backend confirmó la liberación a ${providerFirstName}.`
    : paymentStatus === "not_started"
      ? "No hay fondos retenidos mientras el pago no esté confirmado."
      : "El estado financiero se actualizará cuando el backend confirme la operación.";
  return (
    <Card style={{ gap: space[2], padding: space[3] }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space[3] }}>
        <Text variant="title">{title}</Text>
        <Price value={amountClp} />
      </View>
      <Divider />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <ShieldCheck size={16} color={c.mutedForeground} strokeWidth={2} />
        <Text variant="caption" tone="muted" style={{ flex: 1 }}>
          {note}
        </Text>
      </View>
    </Card>
  );
}
