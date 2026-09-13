/**
 * Detalle de una contratación — el cierre del ciclo de custodia.
 * Contratación, pago y confirmación se muestran SEPARADOS
 * (03-arquitectura-objetivo.md): nunca una sola enumeración.
 *
 * Acción central: firmar la conformidad libera el pago retenido al
 * maestro. Es el comando financiero sensible; en producción va por
 * Edge Function idempotente y aquí se confirma en una hoja inferior
 * antes de ejecutarlo, porque es difícil de revertir.
 */

import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, Check, LifeBuoy, MapPin, ShieldCheck } from "lucide-react-native";
import {
  Alert as VAlert,
  Avatar,
  BottomSheet,
  Button,
  Card,
  Divider,
  Price,
  SectionHeader,
  Skeleton,
  StatusBadge,
  Text,
} from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { useBooking, useConfirmCompletion } from "@/features/booking/queries";
import type {
  Booking,
  BookingStatus,
  ConfirmationStatus,
  PaymentStatus,
} from "@/api/types";

type Tone = "success" | "warning" | "destructive" | "neutral";

const STATUS_LABEL: Record<BookingStatus, { text: string; tone: Tone }> = {
  requested: { text: "Solicitada", tone: "neutral" },
  accepted: { text: "Aceptada", tone: "success" },
  in_progress: { text: "En curso", tone: "success" },
  completion_requested: { text: "Trabajo terminado", tone: "warning" },
  completed: { text: "Completada", tone: "success" },
  rejected: { text: "Rechazada", tone: "destructive" },
  cancelled: { text: "Cancelada", tone: "neutral" },
};

const PAYMENT_LABEL: Record<PaymentStatus, { text: string; tone: Tone }> = {
  not_started: { text: "Sin iniciar", tone: "neutral" },
  pending: { text: "En proceso", tone: "warning" },
  authorized_or_held: { text: "Retenido en custodia", tone: "neutral" },
  paid: { text: "Pagado", tone: "success" },
  release_pending: { text: "Liberación en proceso", tone: "warning" },
  released: { text: "Liberado al maestro", tone: "success" },
  failed: { text: "Fallido", tone: "destructive" },
  cancelled: { text: "Cancelado", tone: "neutral" },
  refund_pending: { text: "Reembolso en proceso", tone: "warning" },
  refunded: { text: "Reembolsado", tone: "neutral" },
};

const CONFIRM_LABEL: Record<ConfirmationStatus, { text: string; tone: Tone }> = {
  not_requested: { text: "Aún no solicitada", tone: "neutral" },
  pending: { text: "Pendiente de tu firma", tone: "warning" },
  confirmed: { text: "Firmada", tone: "success" },
  expired: { text: "Vencida", tone: "destructive" },
  blocked_by_case: { text: "Bloqueada por un caso", tone: "destructive" },
};

export default function ReservaDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const booking = useBooking(id);
  const confirm = useConfirmCompletion();
  const [sheet, setSheet] = React.useState(false);
  const idempotencyKey = React.useRef(`cf-${id}-${Date.now()}`);

  const b = booking.data;
  const canSign = b?.confirmationStatus === "pending";

  const onSign = () => {
    if (!b || confirm.isPending) return;
    confirm.mutate(
      { bookingId: b.id, idempotencyKey: idempotencyKey.current },
      { onSuccess: () => setSheet(false) },
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {/* Cabecera */}
      <View
        style={{
          paddingTop: Math.max(insets.top, space[4]) + space[1],
          paddingHorizontal: space[4],
          paddingBottom: space[3],
          backgroundColor: c.card,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
          flexDirection: "row",
          alignItems: "center",
          gap: space[2],
        }}
      >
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
        <Text variant="title" accessibilityRole="header">Detalle de la reserva</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: space[2], gap: space[3] }}>
        {!b ? (
          booking.isPending ? (
            <View style={{ gap: space[3] }}>
              <Skeleton w="100%" h={68} />
              <Skeleton w="100%" h={140} />
              <Skeleton w="100%" h={90} />
            </View>
          ) : (
            <Card style={{ gap: space[1] }}>
              <Text variant="title">No encontramos esta reserva</Text>
              <Text variant="bodySm" tone="muted">
                Puede que se haya cancelado. Vuelve a Reservas para revisar el listado.
              </Text>
            </Card>
          )
        ) : (
          <>
            {/* Maestro */}
            <Card style={{ flexDirection: "row", alignItems: "center", gap: space[2] + 2, padding: space[3] }}>
              <Avatar initials={b.providerInitials} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text variant="title">{b.providerName}</Text>
                <Text variant="bodySm" tone="muted">{b.trade} · {b.slotLabel}</Text>
              </View>
              <Pressable
                onPress={() => router.push({ pathname: "/provider/[id]", params: { id: b.providerId } })}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Text variant="bodySm" style={{ color: c.primarySubtleForeground, fontFamily: "Inter-Bold" }}>
                  Ver perfil
                </Text>
              </Pressable>
            </Card>

            {/* Estados separados: contratación / pago / confirmación */}
            <View style={{ gap: space[2] }}>
              <SectionHeader title="Estado" />
              <Card style={{ padding: 0 }}>
                <StatusRow label="Contratación" value={STATUS_LABEL[b.status]} />
                <Divider />
                <StatusRow label="Pago" value={PAYMENT_LABEL[b.paymentStatus]} />
                <Divider />
                <StatusRow label="Conformidad" value={CONFIRM_LABEL[b.confirmationStatus]} />
              </Card>
            </View>

            {/* Dirección */}
            <View style={{ gap: space[2] }}>
              <SectionHeader title="Dirección de la visita" />
              <Card style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: space[3] }}>
                <MapPin size={18} color={c.primarySubtleForeground} strokeWidth={2} />
                <Text variant="body" style={{ flex: 1, minWidth: 0 }}>{b.addressLine}</Text>
              </Card>
            </View>

            {/* Monto retenido / liberado */}
            <Card style={{ gap: space[2], padding: space[3] }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space[3] }}>
                <Text variant="title">
                  {b.paymentStatus === "released" ? "Pago liberado" : "Total en custodia"}
                </Text>
                <Price value={b.amountClp} />
              </View>
              <Divider />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <ShieldCheck size={16} color={c.mutedForeground} strokeWidth={2} />
                <Text variant="caption" tone="muted" style={{ flex: 1 }}>
                  {b.paymentStatus === "released"
                    ? `El pago se liberó a ${b.providerName.split(" ")[0]}. Garantía de 6 meses vigente.`
                    : "Se libera al maestro solo cuando firmes la conformidad. Garantía de 6 meses."}
                </Text>
              </View>
            </Card>

            {/* Feedback de resultado */}
            {b.confirmationStatus === "confirmed" ? (
              <VAlert tone="success" title="Conformidad firmada">
                {`Liberamos el pago a ${b.providerName.split(" ")[0]}. Te enviamos la boleta al correo.`}
              </VAlert>
            ) : canSign ? (
              <VAlert tone="warning" title="El maestro marcó el trabajo como terminado">
                Revisa que todo quedó conforme. Al firmar, liberamos el pago retenido; si algo
                salió mal, abre un caso y el pago queda congelado.
              </VAlert>
            ) : b.status === "in_progress" ? (
              <VAlert tone="neutral" title="Visita en curso">
                Cuando el maestro termine, podrás revisar y firmar la conformidad desde aquí.
              </VAlert>
            ) : null}

            {confirm.isError ? (
              <VAlert tone="destructive" title="No pudimos firmar la conformidad">
                Revisa tu conexión y vuelve a intentarlo. No se liberó ningún pago.
              </VAlert>
            ) : null}

            {/* Caso de soporte */}
            {b.confirmationStatus !== "confirmed" ? (
              <Pressable
                onPress={() => router.push("/soporte")}
                accessibilityRole="button"
                style={({ pressed }) => ({
                  minHeight: layout.touchMin,
                  borderRadius: radius.control,
                  borderWidth: 1,
                  borderColor: c.input,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: space[2],
                  paddingHorizontal: space[3],
                  backgroundColor: pressed ? c.muted : "transparent",
                })}
              >
                <LifeBuoy size={18} color={c.foreground} strokeWidth={2} />
                <Text variant="bodySm" style={{ fontFamily: "Inter-Bold" }}>
                  ¿Algo salió mal? Abrir un caso
                </Text>
              </Pressable>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* CTA fija: solo cuando hay conformidad pendiente */}
      {canSign ? (
        <View
          style={{
            backgroundColor: c.card,
            borderTopWidth: 1,
            borderTopColor: c.border,
            paddingHorizontal: space[4],
            paddingTop: space[3],
            paddingBottom: insets.bottom + space[2],
            gap: space[2],
          }}
        >
          <Button variant="primary" size="lg" onPress={() => setSheet(true)}>
            {`Firmar conformidad y liberar $${b!.amountClp.toLocaleString("es-CL")}`}
          </Button>
          <Text variant="caption" tone="muted">
            Al firmar confirmas que el trabajo quedó conforme. Esta acción libera el pago.
          </Text>
        </View>
      ) : null}

      {/* Confirmación en hoja inferior */}
      <BottomSheet visible={sheet} onClose={() => setSheet(false)} title="Firmar la conformidad">
        <View style={{ gap: space[3] }}>
          <Text variant="bodySm" tone="muted">
            {b
              ? `Liberaremos $${b.amountClp.toLocaleString("es-CL")} CLP a ${b.providerName}. Solo hazlo si el trabajo quedó conforme; después no se puede deshacer.`
              : ""}
          </Text>
          <Button variant="primary" size="lg" loading={confirm.isPending} onPress={onSign}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
              {!confirm.isPending ? <Check size={18} color={c.primaryForeground} strokeWidth={2} /> : null}
              <Text variant="body" style={{ color: c.primaryForeground, fontFamily: "Inter-Bold" }}>
                {confirm.isPending ? "Liberando…" : "Confirmo, liberar el pago"}
              </Text>
            </View>
          </Button>
          <Button variant="outline" size="md" onPress={() => setSheet(false)}>
            Todavía no
          </Button>
        </View>
      </BottomSheet>
    </View>
  );
}

function StatusRow({
  label,
  value,
}: {
  label: string;
  value: { text: string; tone: Tone };
}) {
  return (
    <View
      style={{
        minHeight: layout.touchMin,
        paddingHorizontal: space[3],
        paddingVertical: space[2],
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: space[3],
      }}
    >
      <Text variant="body">{label}</Text>
      <StatusBadge tone={value.tone}>{value.text}</StatusBadge>
    </View>
  );
}
