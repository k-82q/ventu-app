/**
 * Campos de correo y contraseña de las pantallas de acceso, con el
 * teclado, autocompletado y gestor de contraseñas configurados.
 */

import React from "react";
import { Field, Input } from "@/theme/components.native";

type FieldProps = { value: string; onChange: (text: string) => void; error?: string };

export function EmailField({ value, onChange, error }: FieldProps) {
  return (
    <Field label="Correo" error={error}>
      <Input
        value={value}
        onChangeText={onChange}
        placeholder="nombre@correo.cl"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        accessibilityLabel="Correo"
        error={!!error}
      />
    </Field>
  );
}

export function PasswordField({
  value,
  onChange,
  error,
  isNew,
  onSubmit,
}: FieldProps & { isNew: boolean; onSubmit: () => void }) {
  return (
    <Field label="Contraseña" hint={isNew ? "Al menos 6 caracteres." : undefined} error={error}>
      <Input
        value={value}
        onChangeText={onChange}
        secureTextEntry
        autoComplete={isNew ? "new-password" : "current-password"}
        textContentType={isNew ? "newPassword" : "password"}
        accessibilityLabel="Contraseña"
        returnKeyType="go"
        onSubmitEditing={onSubmit}
        error={!!error}
      />
    </Field>
  );
}
