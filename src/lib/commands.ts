/**
 * Invocación de Edge Functions (comandos de dominio).
 * Las mutaciones financieras y de estado nunca se ejecutan desde el cliente;
 * pasan por Edge Functions con service-role e Idempotency-Key.
 */

import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { BookingStatus } from "@/api/types";

type Envelope<T> = { ok: true; data: T } | { ok: false; error: { code: string; message: string } };

export type Commands = {
  "booking-create": {
    serviceId: string;
    scheduledAt: string;
    addressId?: string;
    notes?: string;
  };
  "booking-transition": {
    bookingId: string;
    expectedStatus: BookingStatus;
    to: BookingStatus;
  };
  "payment-checkout":
    | { bookingId: string }
    | { action: "commit" | "status"; paymentId: string; token: string };
};

export async function invokeCommand<K extends keyof Commands, T = unknown>(
  name: K,
  body: Commands[K],
): Promise<T> {
  const { data, error } = await supabase.functions.invoke<Envelope<T>>(name, {
    body,
    headers: { "Idempotency-Key": crypto.randomUUID() },
  });

  if (error) {
    if (!(error instanceof FunctionsHttpError)) {
      throw new Error("Esta acción aún no está disponible. Intenta más tarde.");
    }
    const res = error.context as Response;
    const payload = (await res.json().catch(() => null)) as Envelope<T> | null;
    if (payload && !payload.ok) throw new Error(payload.error.message);
    throw new Error(res.status === 404
      ? "Esta acción aún no está disponible. Intenta más tarde."
      : "No pudimos completar la acción. Intenta de nuevo.");
  }

  if (!data?.ok) throw new Error("No pudimos completar la acción. Intenta de nuevo.");
  return data.data;
}
