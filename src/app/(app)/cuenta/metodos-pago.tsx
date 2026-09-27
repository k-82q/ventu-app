/**
 * Medios de pago del cliente. Ventu no guarda el número de tarjeta:
 * lo tokeniza Webpay/Transbank. Aquí solo mostramos los últimos
 * dígitos y el vencimiento que devuelve el PSP.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CreditCard, Plus, ShieldCheck } from "lucide-react-native";
import { Card, Skeleton, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useToast } from "@/theme/toast";
import { usePaymentMethods } from "@/features/account/queries";

export default function MetodosPago() {
  const c = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const methods = usePaymentMethods();

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Medios de pago" />

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[3] }}>
        {methods.isPending ? (
          <>
            <Skeleton w="100%" h={82} />
            <Skeleton w="100%" h={82} />
          </>
        ) : (
          methods.data?.map((m) => (
            <Card key={m.id} style={{ flexDirection: "row", alignItems: "center", gap: space[3], padding: space[3] }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: radius.card,
                  backgroundColor: c.secondary,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <CreditCard size={20} color={c.secondaryForeground} strokeWidth={2} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
                  <Text variant="title" style={{ fontSize: 15 }}>
                    {m.brand} ·· {m.last4}
                  </Text>
                  {m.isDefault ? <StatusBadge tone="success">Predeterminado</StatusBadge> : null}
                </View>
                <Text variant="caption" tone="muted">
                  {m.holder}
                  {m.expLabel ? ` · vence ${m.expLabel}` : " · débito"}
                </Text>
              </View>
            </Card>
          ))
        )}

        <Pressable
          onPress={() => toast("Agregar tarjeta con Webpay estará disponible pronto")}
          accessibilityRole="button"
          accessibilityLabel="Agregar tarjeta con Webpay"
          style={({ pressed }) => ({
            minHeight: layout.touchMin + 4,
            borderRadius: radius.control,
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: c.input,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: space[2],
            backgroundColor: pressed ? c.muted : "transparent",
          })}
        >
          <Plus size={18} color={c.foreground} strokeWidth={2} />
          <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>Agregar tarjeta con Webpay</Text>
        </Pressable>

        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
          <ShieldCheck size={15} color={c.mutedForeground} strokeWidth={2} style={{ marginTop: 2 }} />
          <Text variant="caption" tone="muted" style={{ flex: 1 }}>
            Tus datos de tarjeta los guarda Transbank, no Ventu. Cobramos solo al retener el
            pago de una visita y liberamos cuando firmas la conformidad.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
