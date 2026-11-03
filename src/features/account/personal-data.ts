/**
 * Validación de los datos personales editables (nombre y móvil). RUT y
 * correo no están: se cambian vía Soporte. El móvil se guarda en E.164.
 */

import { z } from "zod";
import { isPhoneEmpty, phoneError } from "@/features/booking/phone";

const toE164 = (raw: string) => `+569${raw.replace(/\D/g, "").replace(/^56/, "").replace(/^9/, "")}`;

export const personalDataSchema = z.object({
  fullName: z.string().trim().min(3, "Escribe tu nombre y apellido.").max(80, "Acorta tu nombre a 80 caracteres."),
  phone: z
    .string()
    .superRefine((raw, ctx) => {
      const message = phoneError(raw);
      if (message) ctx.addIssue({ code: "custom", message });
    })
    .transform((raw) => (isPhoneEmpty(raw) ? null : toE164(raw))),
});

export type PersonalData = z.infer<typeof personalDataSchema>;
