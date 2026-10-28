import React from "react";
import { ScrollView, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { Alert as VAlert, BottomSheet, Button, Field, Input, Text } from "@/theme/components.native";
import { space } from "@/theme/tokens";
import { Chip } from "./Chip";
import { useCreateSupportCase } from "@/features/support/queries";
import { createEvidenceAttempt, evidenceError, type EvidenceAttempt, type EvidenceFile } from "@/features/support/evidence";
import type { CaseCategory } from "@/api/client";
import type { SupportCaseCreation } from "@/api/support";

const CATEGORIES: { value: CaseCategory; label: string }[] = [
  { value: "absence", label: "No asistió" },
  { value: "quality", label: "Calidad" },
  { value: "billing", label: "Cobro" },
  { value: "cancellation", label: "Cancelación" },
  { value: "security", label: "Seguridad" },
];

export function SupportCaseSheet({ visible, bookingId, onClose, onCreated }: { visible: boolean; bookingId: string; onClose: () => void; onCreated: (caseId: string) => void }) {
  const create = useCreateSupportCase();
  const attempt = React.useRef<EvidenceAttempt | undefined>(undefined);
  const [category, setCategory] = React.useState<CaseCategory>("quality");
  const [description, setDescription] = React.useState("");
  const [files, setFiles] = React.useState<EvidenceFile[]>([]);
  const [pickerError, setPickerError] = React.useState<string>();
  const [touched, setTouched] = React.useState(false);
  const [created, setCreated] = React.useState<SupportCaseCreation>();
  const ready = description.trim().length > 0 && description.trim().length <= 2000;

  const resetAttempt = () => {
    if (!create.isPending) attempt.current = undefined;
  };

  const addFiles = (next: EvidenceFile[]) => {
    const invalid = next.map(evidenceError).find(Boolean);
    if (invalid) {
      setPickerError(invalid);
      return;
    }
    setPickerError(undefined);
    resetAttempt();
    setFiles((current) => [...current, ...next]);
  };

  const submit = () => {
    setTouched(true);
    if (!ready || create.isPending) return;
    const currentAttempt = attempt.current ?? createEvidenceAttempt(crypto.randomUUID());
    attempt.current = currentAttempt;
    create.mutate(
      { bookingId, category, description: description.trim(), files, attempt: currentAttempt },
      { onSuccess: setCreated },
    );
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Abrir un caso">
      <View style={{ gap: space[3] }}>
        <Field label="Motivo">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }}>
            {CATEGORIES.map((item) => <Chip key={item.value} label={item.label} active={category === item.value} onPress={() => { if (create.isPending) return; resetAttempt(); setCategory(item.value); }} />)}
          </ScrollView>
        </Field>
        <Field label="Descripción" error={touched && !ready ? "Describe el problema en hasta 2000 caracteres." : undefined}>
          <Input value={description} onChangeText={(value) => { resetAttempt(); setDescription(value); }} multiline numberOfLines={4} maxLength={2000} placeholder="Cuéntanos qué ocurrió" accessibilityLabel="Descripción del caso" editable={!create.isPending} />
        </Field>
        <View style={{ flexDirection: "row", gap: space[2] }}>
          <Button variant="secondary" disabled={create.isPending} onPress={() => void pickLibrary(addFiles)}>Galería</Button>
          <Button variant="secondary" disabled={create.isPending} onPress={() => void pickCamera(addFiles)}>Cámara</Button>
          <Button variant="secondary" disabled={create.isPending} onPress={() => void pickDocuments(addFiles)}>Archivo</Button>
        </View>
        {files.map((file, index) => <View key={`${file.name}-${index}`} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text variant="bodySm" numberOfLines={1} style={{ flex: 1 }}>{file.name}</Text><Button variant="ghost" size="sm" disabled={create.isPending} onPress={() => { resetAttempt(); setFiles((current) => current.filter((_, item) => item !== index)); }}>Quitar</Button></View>)}
        {pickerError ? <VAlert tone="destructive" title="Archivo no válido">{pickerError}</VAlert> : null}
        {create.isError ? <VAlert tone="destructive" title="No pudimos abrir el caso">Revisa tu conexión, los archivos seleccionados y vuelve a intentarlo.</VAlert> : null}
        {created ? (
          <>
            <VAlert tone={created.payoutHold ? "warning" : "neutral"} title="Caso creado">
              {created.payoutHold ? "El pago permanece retenido mientras revisamos el caso." : "Este caso no genera una retención de pago."}
            </VAlert>
            <Button variant="primary" size="lg" onPress={() => onCreated(created.caseId)}>Ver caso</Button>
          </>
        ) : (
          <Button variant="primary" size="lg" loading={create.isPending} disabled={!ready} onPress={submit}>{create.isPending ? "Enviando…" : "Abrir caso"}</Button>
        )}
      </View>
    </BottomSheet>
  );
}

async function pickLibrary(add: (files: EvidenceFile[]) => void): Promise<void> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return;
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true });
  if (!result.canceled) add(result.assets.map((asset) => ({ name: asset.fileName ?? "imagen.jpg", type: asset.mimeType ?? "", size: asset.fileSize ?? 0, uri: asset.uri })));
}

async function pickCamera(add: (files: EvidenceFile[]) => void): Promise<void> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return;
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"] });
  if (!result.canceled) add(result.assets.map((asset) => ({ name: asset.fileName ?? "captura.jpg", type: asset.mimeType ?? "image/jpeg", size: asset.fileSize ?? 0, uri: asset.uri })));
}

async function pickDocuments(add: (files: EvidenceFile[]) => void): Promise<void> {
  const result = await DocumentPicker.getDocumentAsync({ type: ["image/jpeg", "image/png", "image/webp", "application/pdf"], multiple: true, copyToCacheDirectory: true });
  if (!result.canceled) add(result.assets.map((asset) => ({ name: asset.name, type: asset.mimeType ?? "", size: asset.size ?? 0, lastModified: asset.lastModified, uri: asset.uri })));
}
