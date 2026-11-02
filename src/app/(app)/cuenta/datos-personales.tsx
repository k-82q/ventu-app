/**
 * Datos personales del cliente. Cada dato es una fila etiqueta / valor;
 * nombre y móvil se editan en una hoja, RUT y correo solo vía Soporte.
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AtSign, IdCard, MapPin, Phone, User } from "lucide-react-native";
import { Avatar, Button, Card, Divider, Skeleton, Text } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { PersonalDataSheet } from "@/components/PersonalDataSheet";
import { useUserProfile } from "@/features/account/queries";

export default function DatosPersonales() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const profile = useUserProfile();
  const p = profile.data;
  const [editing, setEditing] = React.useState(false);

  const rows = p
    ? ([
        [User, "Nombre", p.name],
        [IdCard, "RUT", p.rut],
        [AtSign, "Correo", p.email],
        [Phone, "Móvil", p.phone],
        [MapPin, "Comuna", p.comuna],
      ] as const)
    : [];

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Datos personales" />

      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[3] }}>
        {p ? (
          <Card style={{ flexDirection: "row", alignItems: "center", gap: space[3], padding: space[3] }}>
            <Avatar initials={p.initials} size={52} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text variant="title">{p.name}</Text>
              <Text variant="bodySm" tone="muted">{p.memberSince}</Text>
            </View>
            <Button size="sm" variant="outline" onPress={() => setEditing(true)}>Editar</Button>
          </Card>
        ) : (
          <Skeleton w="100%" h={76} />
        )}

        {p ? (
          <Card style={{ padding: 0 }}>
            {rows.map(([Icon, label, value], i) => (
              <React.Fragment key={label}>
                {i > 0 && <Divider />}
                <InfoRow Icon={Icon} label={label} value={value} />
              </React.Fragment>
            ))}
          </Card>
        ) : (
          <Skeleton w="100%" h={220} />
        )}

        <Text variant="caption" tone="muted">
          Para cambiar tu RUT o correo escríbenos desde Soporte: son datos que validamos
          contra tu identidad.
        </Text>
      </ScrollView>

      {p ? (
        <PersonalDataSheet
          key={editing ? "open" : "closed"}
          visible={editing}
          initial={{ fullName: p.name, phone: p.phone }}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </View>
  );
}

function InfoRow({ Icon, label, value }: { Icon: typeof User; label: string; value: string }) {
  const c = useTheme();
  return (
    <View style={{ padding: space[3], flexDirection: "row", alignItems: "center", gap: space[3] }}>
      <Icon size={18} color={c.mutedForeground} strokeWidth={2} />
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text variant="label" tone="muted" style={{ fontSize: 10 }}>{label}</Text>
        <Text variant="body" style={{ fontFamily: "Inter-Bold" }}>{value}</Text>
      </View>
    </View>
  );
}
