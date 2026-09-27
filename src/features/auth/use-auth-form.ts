/**
 * Estado de un formulario de acceso: valores, errores por campo (zod),
 * envío en curso y error del servidor.
 *
 * Los errores por campo aparecen recién tras el primer intento de envío
 * y desde ahí se recalculan en vivo. Mientras `pending`, `submit` no hace
 * nada (req. 2.3: sin doble envío).
 */

import React from "react";
import type { z } from "zod";
import { authErrorCopy, type AuthErrorCopy, type AuthFlow } from "./messages";

type Fields = Record<string, string>;

export function useAuthForm<T extends Fields>(options: {
  schema: z.ZodType<T>;
  initial: T;
  flow: AuthFlow;
  onValid: (values: T) => Promise<void>;
}) {
  const { schema, initial, flow, onValid } = options;
  const [values, setValues] = React.useState<T>(initial);
  const [attempted, setAttempted] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [failure, setFailure] = React.useState<AuthErrorCopy | null>(null);

  const parsed = schema.safeParse(values);
  const errors: Partial<Record<keyof T, string>> = {};
  if (attempted && !parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as keyof T;
      errors[field] ??= issue.message;
    }
  }

  const setField = (field: keyof T) => (text: string) => setValues((prev) => ({ ...prev, [field]: text }));

  const submit = async () => {
    setAttempted(true);
    if (pending || !parsed.success) return;
    setPending(true);
    setFailure(null);
    try {
      await onValid(parsed.data);
    } catch (error) {
      setFailure(authErrorCopy(error, flow));
    } finally {
      setPending(false);
    }
  };

  return { values, errors, pending, failure, setField, submit };
}
