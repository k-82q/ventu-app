/**
 * Validación del móvil de contacto de una reserva (Chile: +56 9 XXXX XXXX).
 */

/** Explica qué falta en un móvil chileno; `undefined` si está bien o vacío. */
export function phoneError(raw: string): string | undefined {
  const digits = raw.replace(/\D/g, "").replace(/^56/, "").replace(/^9/, "");
  if (raw.trim() === "") return undefined;
  if (digits.length < 8) return `Faltan ${8 - digits.length} dígitos para un móvil chileno.`;
  if (digits.length > 8) return "Un móvil chileno tiene 8 dígitos después del 9.";
  return undefined;
}

export function isPhoneEmpty(raw: string): boolean {
  return raw.replace(/\D/g, "").length === 0;
}
