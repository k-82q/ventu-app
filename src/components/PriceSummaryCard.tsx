/**
 * Resumen de cobro de la reserva: concepto + total a retener en custodia.
 */

import React from "react";
import { View } from "react-native";
import { Card, Divider, Price, Text } from "@/theme/components.native";
import { space } from "@/theme/tokens";

export function PriceSummaryCard({ amountClp }: { amountClp: number }) {
  return (
    <Card style={{ gap: space[2], padding: space[3] }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space[3] }}>
        <Text variant="body">Visita diagnóstica</Text>
        <Text variant="body" style={{ fontVariant: ["tabular-nums"] }}>
          ${amountClp.toLocaleString("es-CL")}
        </Text>
      </View>
      <Divider />
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space[3] }}>
        <Text variant="title">Total a retener</Text>
        <Price value={amountClp} />
      </View>
    </Card>
  );
}
