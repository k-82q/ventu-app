/**
 * Datos bancarios del maestro para recibir transferencias. No es un
 * dato de tarjeta (R-01) ni dispara ninguna transferencia (R-02): solo
 * guarda a dónde depositar cuando el equipo de pagos procese payouts.
 */

import React from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Alert as VAlert, Button, Field, Input, Skeleton } from "@/theme/components.native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";
import { ScreenHeader } from "@/components/ScreenHeader";
import { Chip } from "@/components/Chip";
import { useToast } from "@/theme/toast";
import { useBankAccount, useSaveBankAccount } from "@/features/maestro/queries";
import type { BankAccountType } from "@/api/provider-settings-types";

const ACCOUNT_TYPES: { value: BankAccountType; label: string }[] = [
  { value: "corriente", label: "Cuenta corriente" },
  { value: "vista", label: "Cuenta vista" },
  { value: "ahorro", label: "Cuenta de ahorro" },
];

export default function DatosBancarios() {
  const c = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const account = useBankAccount();
  const save = useSaveBankAccount();

  const [bankName, setBankName] = React.useState("");
  const [accountType, setAccountType] = React.useState<BankAccountType>("corriente");
  const [accountNumber, setAccountNumber] = React.useState("");
  const [holderName, setHolderName] = React.useState("");
  const [holderRut, setHolderRut] = React.useState("");
  const [loaded, setLoaded] = React.useState(false);

  if (!loaded && account.data) {
    setBankName(account.data.bankName);
    setAccountType(account.data.accountType);
    setAccountNumber(account.data.accountNumber);
    setHolderName(account.data.holderName);
    setHolderRut(account.data.holderRut);
    setLoaded(true);
  }

  const ready =
    bankName.trim().length > 1 &&
    accountNumber.trim().length > 3 &&
    holderName.trim().length > 1 &&
    holderRut.trim().length > 3;

  const onSave = () => {
    if (!ready || save.isPending) return;
    save.mutate(
      { bankName: bankName.trim(), accountType, accountNumber: accountNumber.trim(), holderName: holderName.trim(), holderRut: holderRut.trim() },
      { onSuccess: () => toast("Datos bancarios guardados") },
    );
  };

  if (account.isPending) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <ScreenHeader title="Datos bancarios" />
        <View style={{ padding: space[4], gap: space[3] }}>
          <Skeleton w="100%" h={180} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Datos bancarios" />
      <ScrollView contentContainerStyle={{ padding: space[4], paddingBottom: insets.bottom + space[4], gap: space[3] }}>
        <Field label="Banco">
          <Input value={bankName} onChangeText={setBankName} placeholder="Banco de Chile" accessibilityLabel="Banco" />
        </Field>
        <Field label="Tipo de cuenta">
          <View style={{ flexDirection: "row", gap: space[2], flexWrap: "wrap" }}>
            {ACCOUNT_TYPES.map((t) => (
              <Chip key={t.value} label={t.label} active={accountType === t.value} onPress={() => setAccountType(t.value)} />
            ))}
          </View>
        </Field>
        <Field label="Número de cuenta">
          <Input
            value={accountNumber}
            onChangeText={setAccountNumber}
            placeholder="00123456789"
            keyboardType="number-pad"
            accessibilityLabel="Número de cuenta"
          />
        </Field>
        <Field label="Nombre del titular">
          <Input value={holderName} onChangeText={setHolderName} placeholder="Rodrigo Aravena" accessibilityLabel="Nombre del titular" />
        </Field>
        <Field label="RUT del titular">
          <Input value={holderRut} onChangeText={setHolderRut} placeholder="16.842.913-K" accessibilityLabel="RUT del titular" />
        </Field>

        {save.isError ? (
          <VAlert tone="destructive" title="No pudimos guardar tus datos bancarios">
            Revisa tu conexión y vuelve a intentarlo.
          </VAlert>
        ) : null}

        <Button variant="primary" size="lg" loading={save.isPending} disabled={!ready} onPress={onSave}>
          {save.isPending ? "Guardando…" : "Guardar datos bancarios"}
        </Button>
      </ScrollView>
    </View>
  );
}
