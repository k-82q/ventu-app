/**
 * Validación de los formularios de acceso (req. 2.4 / 3.4), antes de
 * llamar a Supabase. Cada mensaje dice qué falta y cómo arreglarlo
 * (DESIGN-RULES §8).
 */

import { z } from "zod";

const MIN_PASSWORD = 6;

const email = z.string().trim().pipe(z.email("Escribe un correo válido, por ejemplo nombre@correo.cl."));
const password = z.string().min(MIN_PASSWORD, `La contraseña necesita al menos ${MIN_PASSWORD} caracteres.`);

export const loginSchema = z.object({ email, password });

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Escribe tu nombre (al menos 2 letras)."),
  email,
  password,
});

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
