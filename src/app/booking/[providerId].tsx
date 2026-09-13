/**
 * 4 · Reserva — pago en custodia. Wizard Dirección / Horario / Pago
 * en una columna. El CTA dice exactamente lo que hará (DESIGN-RULES §8):
 * «Confirmar y pagar $32.000». El pago real irá por Edge Function +
 * PSP con idempotencia; aquí se simula la creación de reserva.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, Check, CreditCard } from "lucide-react-native";
import {
  Alert as VAlert,
  Avatar,
  Card,
  Divider,
  Field,
  Input,
  Price,
  SectionHeader,
  Skeleton,
  Text,
} from "@/theme/components.native";
import { useTheme, elevation } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { useAddresses, useProvider, useSlots } from "@/features/catalog/queries";
import { useCreateBooking } from "@/features/booking/queries";

/** Valida un móvil chileno (+56 9 XXXX XXXX) y explica qué falta. */
function phoneError(raw: string): string | undefined {
  const digits = raw.replace(/\D/g, "").replace(/^56/, "").replace(/^9/, "");
  if (raw.trim() === "") return undefined;
  if (digits.length < 8) return `Faltan ${8 - digits.length} dígitos para un móvil chileno.`;
  if (digits.length > 8) return "Un móvil chileno tiene 8 dígitos después del 9.";
  return undefined;
}

export default function Reserva() {
  const { providerId } = useLocalSearchParams<{ providerId: string }>();
  const c = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const provider = useProvider(providerId);
  const slots = useSlots(providerId);
  const addresses = useAddresses();
  const create = useCreateBooking();

  const [slotId, setSlotId] = React.useState<string>();
  const [phone, setPhone] = React.useState("");
  const [touched, setTouched] = React.useState(false);
  const idempotencyKey = React.useRef(`bk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  React.useEffect(() => {
    if (!slotId && slots.data?.length) setSlotId(slots.data[0].id);
  }, [slots.data, slotId]);

  const p = provider.data;
  const address = addresses.data?.[0];
  const slot = slots.data?.find((s) => s.id === slotId);
  const phoneErr = phoneError(phone);
  const phoneMissing = phone.replace(/\D/g, "").length === 0;
  const paymentDone = !phoneErr && !phoneMissing && !!slot && !!address;

  const step = { address: !!address, slot: !!slot, payment: false };

  const onConfirm = () => {
    setTouched(true);
    if (!paymentDone || !p || !slot || !address || create.isPending) return;
    create.mutate(
      {
        providerId: p.id,
        slotLabel: slot.label,
        addressLine: address.line,
        phone,
        idempotencyKey: idempotencyKey.current,
      },
      { onSuccess: () => router.replace("/reservas") },
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {/* Cabecera + pasos */}
      <View
        style={{
          paddingTop: Math.max(insets.top, space[4]) + space[1],
          paddingHorizontal: space[4],
          paddingBottom: space[3],
          backgroundColor: c.card,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
          gap: space[3],
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Volver"
            style={{
              width: layout.touchMin,
              height: layout.touchMin,
              marginLeft: -10,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ArrowLeft size={22} color={c.foreground} strokeWidth={2} />
          </Pressable>
          <Text variant="title" accessibilityRole="header">Reserva</Text>
        </View>

        <View style={{ flexDirection: "row", gap: space[2] }}>
          <StepMark label="Dirección" done={step.address} />
          <StepMark label="Horario" done={step.slot} />
          <StepMark label="Pago" done={step.payment} />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: space[2], gap: space[3] }}>
        {/* Maestro elegido */}
        {p ? (
          <Card style={{ flexDirection: "row", alignItems: "center", gap: space[2] + 2, padding: space[3] }}>
            <Avatar initials={p.initials} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text variant="title">{p.name}</Text>
              <Text variant="bodySm" tone="muted">
                {p.trade}
                {p.credential ? ` · ${p.credential} vigente` : ""}
              </Text>
            </View>
            <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button">
              <Text variant="bodySm" style={{ color: c.primarySubtleForeground, fontFamily: "Inter-Bold" }}>
                Cambiar
              </Text>
            </Pressable>
          </Card>
        ) : (
          <Skeleton w="100%" h={68} />
        )}

        {/* Dirección */}
        <View style={{ gap: space[2] }}>
          <SectionHeader title="Dirección de la visita" />
          {address ? (
            <View
              style={{
                minHeight: layout.touchMin,
                backgroundColor: c.primarySubtle,
                borderWidth: 1,
                borderColor: c.primary,
                borderRadius: radius.control,
                padding: 10,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <Check size={18} color={c.primarySubtleForeground} strokeWidth={2} />
              <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>{address.line}</Text>
                <Text variant="caption" style={{ color: c.primarySubtleForeground }}>{address.detail}</Text>
              </View>
            </View>
          ) : (
            <Skeleton w="100%" h={44} />
          )}
        </View>

        {/* Franja horaria */}
        <View style={{ gap: space[2] }}>
          <SectionHeader title="Franja horaria" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {slots.data?.map((s) => {
              const on = s.id === slotId;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => setSlotId(s.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={{
                    height: layout.touchMin,
                    minWidth: "48%",
                    flexGrow: 1,
                    borderRadius: radius.control,
                    borderWidth: 1,
                    borderColor: on ? c.primary : c.input,
                    backgroundColor: on ? c.primarySubtle : c.card,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    variant="body"
                    style={{
                      color: on ? c.primarySubtleForeground : c.foreground,
                      fontFamily: on ? "Inter-Bold" : "Inter-Regular",
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {s.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Móvil de contacto */}
        <Field
          label="Móvil de contacto"
          error={touched && phoneMissing ? "Ingresa un móvil para coordinar la visita." : phoneErr}
        >
          <Input
            value={phone}
            onChangeText={setPhone}
            onBlur={() => setTouched(true)}
            placeholder="+56 9 1234 5678"
            keyboardType="phone-pad"
            inputMode="tel"
            autoComplete="tel"
            textContentType="telephoneNumber"
            accessibilityLabel="Móvil de contacto"
            error={!!phoneErr || (touched && phoneMissing)}
          />
        </Field>

        {/* Resumen */}
        {p ? (
          <Card style={{ gap: space[2], padding: space[3] }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space[3] }}>
              <Text variant="body">Visita diagnóstica</Text>
              <Text variant="body" style={{ fontVariant: ["tabular-nums"] }}>
                ${p.visitPriceClp.toLocaleString("es-CL")}
              </Text>
            </View>
            <Divider />
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space[3] }}>
              <Text variant="title">Total a retener</Text>
              <Price value={p.visitPriceClp} />
            </View>
          </Card>
        ) : null}

        <VAlert tone="neutral" title="Pago en custodia">
          {`Liberamos el pago a ${p?.name.split(" ")[0] ?? "tu maestro"} cuando firmes la conformidad. Garantía de 6 meses.`}
        </VAlert>

        {create.isError ? (
          <VAlert tone="destructive" title="No pudimos crear la reserva">
            Revisa tu conexión y vuelve a intentarlo. No se realizó ningún cobro.
          </VAlert>
        ) : null}
      </ScrollView>

      {/* CTA fija */}
      <View
        style={[
          {
            backgroundColor: c.card,
            borderTopWidth: 1,
            borderTopColor: c.border,
            paddingHorizontal: space[4],
            paddingTop: space[3],
            paddingBottom: insets.bottom + space[2],
            gap: space[2],
          },
        ]}
      >
        <Pressable
          onPress={onConfirm}
          disabled={create.isPending}
          accessibilityRole="button"
          accessibilityState={{ disabled: !paymentDone, busy: create.isPending }}
          style={({ pressed }) => [
            {
              height: 52,
              borderRadius: radius.control,
              backgroundColor: pressed ? c.primaryActive : c.primary,
              opacity: paymentDone ? 1 : 0.55,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: space[2],
            },
            pressed && elevation.floating,
          ]}
        >
          <CreditCard size={18} color={c.primaryForeground} strokeWidth={2} />
          <Text
            variant="body"
            style={{ color: c.primaryForeground, fontFamily: "Inter-Bold", fontVariant: ["tabular-nums"] }}
          >
            {create.isPending
              ? "Procesando…"
              : `Confirmar y pagar $${(p?.visitPriceClp ?? 0).toLocaleString("es-CL")}`}
          </Text>
        </Pressable>
        <Text variant="caption" tone="muted">
          Materiales aparte, se cotizan en terreno · Webpay Plus · boleta al correo
        </Text>
      </View>
    </View>
  );
}

function StepMark({ label, done }: { label: string; done: boolean }) {
  const c = useTheme();
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <View style={{ height: 3, borderRadius: 2, backgroundColor: done ? c.primary : c.secondary }} />
      <Text variant="label" style={{ color: done ? c.primarySubtleForeground : c.mutedForeground }}>
        {label}
      </Text>
    </View>
  );
}
