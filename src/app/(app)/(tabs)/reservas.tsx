/**
 * Contrataciones del cliente. Estados de contratación y pago se muestran
 * por separado (03-arquitectura-objetivo.md): nunca una sola enumeración.
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight } from "lucide-react-native";
import { Avatar, Card, Divider, Skeleton, StatusBadge, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { useBookings } from "@/features/booking/queries";
import type { Booking, BookingStatus, PaymentStatus } from "@/api/types";

const STATUS_LABEL: Record<BookingStatus, { text: string; tone: "success" | "warning" | "destructive" | "neutral" }> = {
  requested: { text: "Solicitada", tone: "neutral" },
  accepted: { text: "Aceptada", tone: "success" },
  in_progress: { text: "En curso", tone: "success" },
  completion_requested: { text: "Por confirmar", tone: "warning" },
  completed: { text: "Completada", tone: "success" },
  rejected: { text: "Rechazada", tone: "destructive" },
  cancelled: { text: "Cancelada", tone: "neutral" },
};

const PAYMENT_LABEL: Partial<Record<PaymentStatus, string>> = {
  authorized_or_held: "Pago retenido en custodia",
  paid: "Pago realizado",
  release_pending: "Liberación en proceso",
  released: "Pago liberado al maestro",
  refund_pending: "Reembolso en proceso",
  partially_refunded: "Reembolso parcial confirmado",
  refunded: "Reembolsado",
  failed: "Pago fallido",
};

export default function Reservas() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const bookings = useBookings();

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View
        style={{
          paddingTop: Math.max(insets.top, space[4]) + space[1],
          paddingHorizontal: space[4],
          paddingBottom: space[3],
          backgroundColor: c.card,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
        }}
      >
        <Text variant="headline" accessibilityRole="header">Reservas</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: space[4], gap: space[3] }}>
        {bookings.isPending ? (
          <>
            <Skeleton w="100%" h={104} />
            <Skeleton w="100%" h={104} />
          </>
        ) : bookings.data?.length ? (
          bookings.data.map((b) => <BookingCard key={b.id} booking={b} />)
        ) : (
          <Card style={{ gap: space[1] }}>
            <Text variant="title">Aún no tienes reservas</Text>
            <Text variant="bodySm" tone="muted">
              Busca un maestro en Explorar y agenda tu primera visita.
            </Text>
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

function BookingCard({ booking }: { booking: Booking }) {
  const c = useTheme();
  const router = useRouter();
  const st = STATUS_LABEL[booking.status];
  const pay = PAYMENT_LABEL[booking.paymentStatus];
  const needsSignature = booking.confirmationStatus === "pending";

  return (
    <Card
      onPress={() => router.push({ pathname: "/reserva/[id]", params: { id: booking.id } })}
      style={{ gap: space[2], padding: space[3] }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space[3] }}>
        <Avatar initials={booking.providerInitials} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text variant="title">{booking.providerName}</Text>
          <Text variant="bodySm" tone="muted">
            {booking.trade} · {booking.slotLabel}
          </Text>
        </View>
        <StatusBadge tone={st.tone}>{st.text}</StatusBadge>
      </View>
      <Divider />
      <View style={{ gap: 2 }}>
        <Text variant="bodySm" tone="muted">{booking.addressLine}</Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          {pay ? <Text variant="caption" tone="muted">{pay}</Text> : <View />}
          <Text variant="bodySm" style={{ fontFamily: "Inter-Bold", fontVariant: ["tabular-nums"], color: c.foreground }}>
            ${booking.amountClp.toLocaleString("es-CL")} CLP
          </Text>
        </View>
      </View>
      {needsSignature ? (
        <>
          <Divider />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[2] }}>
            <Text variant="bodySm" style={{ color: c.warningSubtleForeground, fontFamily: "Inter-Bold" }}>
              Pendiente de tu firma
            </Text>
            <ChevronRight size={18} color={c.warningSubtleForeground} strokeWidth={2} />
          </View>
        </>
      ) : null}
    </Card>
  );
}
