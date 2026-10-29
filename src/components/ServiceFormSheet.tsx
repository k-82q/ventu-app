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
import { useAuth } from "@/providers/AuthProvider";
import { readServiceDraft, writeServiceDraft } from "@/features/connectivity/service-draft";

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
  const { session } = useAuth();
  const categories = useCategories();
  const [categoryId, setCategoryId] = React.useState<string>();
  const [title, setTitle] = React.useState("");
  const [price, setPrice] = React.useState("");
  const [warranty, setWarranty] = React.useState("");
  const [touched, setTouched] = React.useState(false);
  const [draftReady, setDraftReady] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    if (!visible || !session?.user.id) return () => { active = false; };
    void readServiceDraft(session.user.id).then((draft) => {
      if (!active || !draft) return;
      setCategoryId(draft.categoryId);
      setWarranty(draft.warrantyMonths === undefined ? "" : String(draft.warrantyMonths));
    }).catch((error: unknown) => {
      console.warn("No se pudo leer el borrador del servicio", error instanceof Error ? error.message : "error desconocido");
    }).finally(() => {
      if (active) setDraftReady(true);
    });
    return () => { active = false; };
  }, [session?.user.id, visible]);

  React.useEffect(() => {
    if (!draftReady || !visible || !session?.user.id) return;
    void writeServiceDraft(session.user.id, {
      categoryId,
      warrantyMonths: warranty ? Number(warranty.replace(/\D/g, "")) || 0 : undefined,
    }).catch((error: unknown) => {
      console.warn("No se pudo guardar el borrador del servicio", error instanceof Error ? error.message : "error desconocido");
    });
  }, [categoryId, draftReady, session?.user.id, visible, warranty]);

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
              <Chip key={cat.id} label={cat.name} active={draftReady && categoryId === cat.id} onPress={() => setCategoryId(cat.id)} />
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
            value={draftReady ? warranty : ""}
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
