/**
 * Monto de una contratación: en custodia o ya liberado al maestro.
 */

import React from "react";
import { View } from "react-native";
import { ShieldCheck } from "lucide-react-native";
import { Card, Divider, Price, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";

export function CustodyAmountCard({
  amountClp,
  released,
  providerFirstName,
}: {
  amountClp: number;
  released: boolean;
  providerFirstName: string;
}) {
  const c = useTheme();
  return (
    <Card style={{ gap: space[2], padding: space[3] }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space[3] }}>
        <Text variant="title">{released ? "Pago liberado" : "Total en custodia"}</Text>
        <Price value={amountClp} />
      </View>
      <Divider />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <ShieldCheck size={16} color={c.mutedForeground} strokeWidth={2} />
        <Text variant="caption" tone="muted" style={{ flex: 1 }}>
          {released
            ? `El pago se liberó a ${providerFirstName}. Garantía de 6 meses vigente.`
            : "Se libera al maestro solo cuando firmes la conformidad. Garantía de 6 meses."}
        </Text>
      </View>
    </Card>
  );
}
