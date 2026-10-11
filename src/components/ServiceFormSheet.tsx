/**
 * Hoja para publicar un servicio nuevo: categoría, título, precio de
 * visita y garantía. Mismo patrón de validación que el resto de la app
 * (campo + error, botón deshabilitado hasta que esté listo).
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { Alert as VAlert, BottomSheet, Button, Field, Input } from "@/theme/components.native";
import { space } from "@/theme/tokens";
import { Chip } from "@/components/Chip";
import { useCategories } from "@/features/catalog/queries";
import type { CreateServiceInput } from "@/api/client";

export function ServiceFormSheet({
  visible,
  pending,
  failed,
  onSubmit,
  onClose,
}: {
  visible: boolean;
  pending: boolean;
  failed: boolean;
  onSubmit: (input: CreateServiceInput) => void;
  onClose: () => void;
}) {
  const categories = useCategories();
  const [categoryId, setCategoryId] = React.useState<string>();
  const [title, setTitle] = React.useState("");
  const [price, setPrice] = React.useState("");
  const [warranty, setWarranty] = React.useState("");
  const [touched, setTouched] = React.useState(false);

  const priceClp = Number(price.replace(/\D/g, ""));
  const ready = !!categoryId && title.trim().length >= 3 && priceClp > 0;

  const onConfirm = () => {
    setTouched(true);
    if (!ready || pending) return;
    onSubmit({
      categoryId: categoryId!,
      title: title.trim(),
      priceClp,
      warrantyMonths: Number(warranty.replace(/\D/g, "")) || 0,
    });
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Publicar servicio">
      <View style={{ gap: space[3] }}>
        <Field label="Oficio" error={touched && !categoryId ? "Elige un oficio." : undefined}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }}>
            {categories.data?.map((cat) => (
              <Chip key={cat.id} label={cat.name} active={categoryId === cat.id} onPress={() => setCategoryId(cat.id)} />
            ))}
          </ScrollView>
        </Field>
        <Field label="Título del servicio" error={touched && title.trim().length < 3 ? "Describe el servicio." : undefined}>
          <Input
            value={title}
            onChangeText={setTitle}
            placeholder="Filtración bajo lavaplatos"
            accessibilityLabel="Título del servicio"
          />
        </Field>
        <Field label="Precio de visita (CLP)" error={touched && priceClp <= 0 ? "Ingresa un precio mayor a 0." : undefined}>
          <Input
            value={price}
            onChangeText={setPrice}
            placeholder="25000"
            keyboardType="number-pad"
            inputMode="numeric"
            accessibilityLabel="Precio de visita en pesos chilenos"
          />
        </Field>
        <Field label="Garantía (meses, opcional)">
          <Input
            value={warranty}
            onChangeText={setWarranty}
            placeholder="6"
            keyboardType="number-pad"
            inputMode="numeric"
            accessibilityLabel="Meses de garantía"
          />
        </Field>
        {failed ? (
          <VAlert tone="destructive" title="No pudimos publicar el servicio">
            Revisa tu conexión y vuelve a intentarlo.
          </VAlert>
        ) : null}
        <Button variant="primary" size="lg" loading={pending} disabled={!ready} onPress={onConfirm}>
          {pending ? "Publicando…" : "Publicar servicio"}
        </Button>
      </View>
    </BottomSheet>
  );
}
