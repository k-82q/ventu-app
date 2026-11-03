/**
 * 4 · Reserva — pago en custodia. Wizard Dirección / Horario / Pago
 * en una columna. El CTA dice exactamente lo que hará (DESIGN-RULES §8):
 * «Confirmar y pagar $32.000». El pago real irá por Edge Function +
 * PSP con idempotencia; aquí se simula la creación de reserva.
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert as VAlert, Button, Field, Input, SectionHeader, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { BookingSteps } from "@/components/BookingSteps";
import { ProviderSummaryCard } from "@/components/ProviderSummaryCard";
import { SelectedAddressCard } from "@/components/SelectedAddressCard";
import { SlotPicker } from "@/components/SlotPicker";
import { PriceSummaryCard } from "@/components/PriceSummaryCard";
import { StickyFooter } from "@/components/StickyFooter";
import { PayButton } from "@/components/PayButton";
import { useAddresses, useProvider, useSlots } from "@/features/catalog/queries";
import { useCreateBooking } from "@/features/booking/queries";
import { isPhoneEmpty, phoneError } from "@/features/booking/phone";

const FOOTER_NOTE = "Materiales aparte, se cotizan en terreno · El pago se gestiona por separado";

export default function Reserva() {
  const { providerId, serviceId } = useLocalSearchParams<{ providerId: string; serviceId?: string }>();
  const c = useTheme();
  const router = useRouter();
  const [slotDays, setSlotDays] = React.useState(7);

  const provider = useProvider(providerId, serviceId);
  const slots = useSlots(providerId, serviceId, slotDays);
  const addresses = useAddresses();
  const create = useCreateBooking();

  const [pickedSlotId, setSlotId] = React.useState<string>();
  const [phone, setPhone] = React.useState("");
  const [touched, setTouched] = React.useState(false);
  const p = provider.data;
  const address = addresses.data?.[0];
  const slotId = pickedSlotId ?? slots.data?.[0]?.id;
  const slot = slots.data?.find((s) => s.id === slotId);
  const ready = !!serviceId && !!slot && !!address && !isPhoneEmpty(phone) && !phoneError(phone);

  const onConfirm = () => {
    setTouched(true);
    if (!ready || !p || !slot || !address || create.isPending) return;
    create.mutate(
      { serviceId: slot.serviceId, scheduledAt: slot.startsAt, addressId: address.id, phone },
      { onSuccess: () => router.replace("/reservas") },
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Reserva">
        <BookingSteps address={!!address} slot={!!slot} payment={false} />
      </ScreenHeader>

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: space[2], gap: space[3] }}>
        <ChosenProvider provider={p} serviceSelected={!!serviceId} onChange={() => router.back()} />

        <View style={{ gap: space[2] }}>
          <SectionHeader title="Dirección de la visita" />
          {address ? <SelectedAddressCard line={address.line} detail={address.detail} /> : <Skeleton w="100%" h={44} />}
        </View>

        <View style={{ gap: space[2] }}>
          <SectionHeader title="Franja horaria" />
          <SlotPicker slots={slots.data ?? []} selectedId={slotId} onSelect={setSlotId} />
          {slots.isError ? (
            <VAlert tone="destructive" title="No se pudo consultar la disponibilidad">
              Intenta ampliar el período cuando la conexión esté disponible.
            </VAlert>
          ) : null}
          {slots.isSuccess && slots.data.length === 0 ? (
            <VAlert tone="neutral" title="Sin horarios disponibles">
              No hay franjas reservables en este período.
            </VAlert>
          ) : null}
          {slotDays < 14 ? (
            <Button
              variant="outline"
              size="sm"
              loading={slots.isPending}
              onPress={() => setSlotDays((days) => days + 7)}
            >
              Ver más fechas
            </Button>
          ) : null}
        </View>

        <PhoneField value={phone} onChange={setPhone} onBlur={() => setTouched(true)} touched={touched} />

        {p ? <PriceSummaryCard amountClp={p.visitPriceClp} /> : null}

        <CustodyNotes failed={create.isError} />
      </ScrollView>

      <StickyFooter>
        <PayButton ready={ready} pending={create.isPending} onPress={onConfirm} />
        <Text variant="caption" tone="muted">{FOOTER_NOTE}</Text>
      </StickyFooter>
    </View>
  );
}

function PhoneField({
  value,
  onChange,
  onBlur,
  touched,
}: {
  value: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  touched: boolean;
}) {
  const err = phoneError(value);
  const missing = touched && isPhoneEmpty(value);
  return (
    <Field label="Móvil de contacto" error={missing ? "Ingresa un móvil para coordinar la visita." : err}>
      <Input
        value={value}
        onChangeText={onChange}
        onBlur={onBlur}
        placeholder="+56 9 1234 5678"
        keyboardType="phone-pad"
        inputMode="tel"
        autoComplete="tel"
        textContentType="telephoneNumber"
        accessibilityLabel="Móvil de contacto"
        error={!!err || missing}
      />
    </Field>
  );
}

function CustodyNotes({ failed }: { failed: boolean }) {
  return (
    <>
      <VAlert tone="neutral" title="Pago en custodia">
        La reserva se crea ahora; la conformidad del servicio y el estado del pago se actualizarán por separado.
      </VAlert>
      {failed ? (
        <VAlert tone="destructive" title="No pudimos crear la reserva">
          Revisa tu conexión y vuelve a intentarlo. No se realizó ningún cobro.
        </VAlert>
      ) : null}
    </>
  );
}

type LoadedProvider = NonNullable<ReturnType<typeof useProvider>["data"]>;

function ChosenProvider({ provider: p, serviceSelected, onChange }: { provider: LoadedProvider | null | undefined; serviceSelected: boolean; onChange: () => void }) {
  if (!p) return <Skeleton w="100%" h={68} />;
  return (
    <View style={{ gap: space[2] }}>
      <ProviderSummaryCard
        initials={p.initials}
        name={p.name}
        subtitle={[p.selectedServiceName, p.trade, p.credential ? `${p.credential} vigente` : undefined].filter(Boolean).join(" · ")}
        actionLabel="Cambiar"
        onAction={onChange}
      />
      {!serviceSelected ? <VAlert tone="warning" title="Selecciona un servicio">Vuelve al perfil del maestro y elige el servicio que necesitas.</VAlert> : null}
    </View>
  );
}
