/**
 * Validación del alta de dirección, antes de insertar en Supabase.
 * Cada mensaje dice qué falta y cómo arreglarlo (DESIGN-RULES §8).
 */

import { z } from "zod";

export const addressSchema = z.object({
  label: z.string().trim().max(30, "Usa un alias corto, por ejemplo «Casa» o «Trabajo»."),
  line: z.string().trim().min(5, "Escribe calle y número, por ejemplo «Av. Providencia 1642»."),
  detail: z.string().trim().max(120, "Acorta el detalle a 120 caracteres."),
  isDefault: z.boolean(),
});

export type AddressValues = z.infer<typeof addressSchema>;
