/**
 * Servicios publicados por el maestro: activar/pausar, borrar y agregar.
 * Pausar (no borrar) es la acción por defecto porque no pierde el
 * historial de reservas asociadas al servicio.
 */

import React from "react";
import { Pressable, ScrollView, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Plus, Trash2 } from "lucide-react-native";
import { Card, Price, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { layout, radius, space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { ServiceFormSheet } from "@/components/ServiceFormSheet";
import { useToast } from "@/theme/toast";
import {
  useCreateService,
  useDeleteService,
  useMyServices,
  useSetServiceActive,
} from "@/features/maestro/queries";
import type { ManagedService } from "@/api/provider-settings-types";
import { useAuth } from "@/providers/AuthProvider";
import { clearServiceDraft } from "@/features/connectivity/service-draft";

export default function Servicios() {
  const c = useTheme();
  const toast = useToast();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const services = useMyServices();
  const create = useCreateService();
  const setActive = useSetServiceActive();
  const remove = useDeleteService();
  const [sheet, setSheet] = React.useState(false);

  const onToggle = (s: ManagedService) =>
    setActive.mutate(
      { id: s.id, isActive: !s.isActive },
      { onError: () => toast("No pudimos actualizar el servicio") },
    );

  const onDelete = (s: ManagedService) =>
    remove.mutate(s.id, { onError: () => toast("No pudimos eliminar el servicio") });

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Servicios publicados" />

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[3] }}>
        {services.isPending ? (
          <>
            <Skeleton w="100%" h={84} />
            <Skeleton w="100%" h={84} />
          </>
        ) : services.data?.length ? (
          services.data.map((s) => (
            <ServiceRow key={s.id} service={s} onToggle={() => onToggle(s)} onDelete={() => onDelete(s)} />
          ))
        ) : (
          <Card style={{ gap: space[1] }}>
            <Text variant="title">Sin servicios publicados</Text>
            <Text variant="bodySm" tone="muted">Agrega al menos uno para aparecer en el catálogo.</Text>
          </Card>
        )}

        <Pressable
          onPress={() => setSheet(true)}
          accessibilityRole="button"
          accessibilityLabel="Agregar servicio"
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
          <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>Agregar servicio</Text>
        </Pressable>
      </ScrollView>

      <ServiceFormSheet
        key={`${session?.user.id ?? "signed-out"}:${sheet ? "open" : "closed"}`}
        visible={sheet}
        pending={create.isPending}
        failed={create.isError}
        onSubmit={(input) => create.mutate(input, {
          onSuccess: () => {
            if (session?.user.id) {
              void clearServiceDraft(session.user.id).catch((error: unknown) => {
                console.warn("No se pudo limpiar el borrador del servicio", error instanceof Error ? error.message : "error desconocido");
              });
            }
            setSheet(false);
          },
        })}
        onClose={() => setSheet(false)}
      />
    </View>
  );
}

function ServiceRow({
  service,
  onToggle,
  onDelete,
}: {
  service: ManagedService;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const c = useTheme();
  return (
    <Card style={{ gap: space[2], padding: space[3] }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space[2] }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text variant="title" style={{ fontSize: 15 }}>{service.title}</Text>
          <Text variant="caption" tone="muted">
            {service.categoryName}{service.warrantyMonths > 0 ? ` · Garantía ${service.warrantyMonths} meses` : ""}
          </Text>
        </View>
        <Pressable onPress={onDelete} accessibilityRole="button" accessibilityLabel={`Eliminar ${service.title}`} style={{ padding: (layout.touchMin - 18) / 2, margin: -(layout.touchMin - 18) / 2 }}>
          <Trash2 size={18} color={c.destructive} strokeWidth={2} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Price value={service.priceClp} size={17} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
          <Text variant="bodySm" tone="muted">{service.isActive ? "Visible" : "Pausado"}</Text>
          <Switch
            value={service.isActive}
            onValueChange={onToggle}
            trackColor={{ true: c.primary, false: c.muted }}
            thumbColor={c.card}
            ios_backgroundColor={c.muted}
            accessibilityLabel={`Visible en catálogo: ${service.title}`}
          />
        </View>
      </View>
    </Card>
  );
}
