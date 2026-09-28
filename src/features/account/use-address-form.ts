/**
 * Estado del formulario de dirección nueva: valores, errores por campo
 * (zod, visibles tras el primer intento) y envío vía useCreateAddress.
 * Mientras se guarda, `submit` no hace nada (sin doble envío).
 */

import React from "react";
import { addressSchema, type AddressValues } from "./address-schema";
import { useCreateAddress } from "./queries";

type TextField = Exclude<keyof AddressValues, "isDefault">;

const INITIAL: AddressValues = { label: "", line: "", detail: "", isDefault: false };

export function useAddressForm(onSaved: () => void) {
  const create = useCreateAddress();
  const [values, setValues] = React.useState<AddressValues>(INITIAL);
  const [attempted, setAttempted] = React.useState(false);

  const parsed = addressSchema.safeParse(values);
  const errors: Partial<Record<TextField, string>> = {};
  if (attempted && !parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as TextField;
      errors[field] ??= issue.message;
    }
  }

  const setField = (field: TextField) => (text: string) => setValues((prev) => ({ ...prev, [field]: text }));
  const setDefault = (isDefault: boolean) => setValues((prev) => ({ ...prev, isDefault }));

  const submit = () => {
    setAttempted(true);
    if (create.isPending || !parsed.success) return;
    create.mutate(parsed.data, { onSuccess: onSaved });
  };

  return {
    values,
    errors,
    pending: create.isPending,
    failed: create.isError,
    setField,
    setDefault,
    submit,
  };
}
