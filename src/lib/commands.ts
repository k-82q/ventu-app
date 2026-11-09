/**
 * Invocación de Edge Functions (comandos de dominio).
 * Las mutaciones financieras y de estado nunca se ejecutan desde el cliente;
 * pasan por Edge Functions con service-role e Idempotency-Key.
 */

import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { BookingStatus } from "@/api/types";

type Envelope<T> = { ok: true; data: T } | { ok: false; error: { code: string; message: string } };

/** Conserva el `code` del backend — algunos llamadores necesitan distinguir casos (p. ej. OBS-96). */
export class CommandError extends Error {
  readonly code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = "CommandError";
    this.code = code;
  }
}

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
  "confirm-completion": { bookingId: string; code: string };
  "request-completion": { bookingId: string };
  "payment-checkout":
    | { bookingId: string }
    | { action: "commit" | "status"; paymentId: string; token: string };
  "auth-signup": {
    email: string;
    password: string;
    fullName: string;
    acceptances: { slug: string; version: string }[];
  };
  "booking-permissions": { bookingIds: string[] };
  "booking-cancel": { bookingId: string; reason: string };
  "support-case-command":
    | { action: "request_staging"; bookingId: string; mime: string; size: number }
    | { action: "create"; bookingId: string; category: string; description: string; stagingIds: string[] }
    | { action: "read_case"; caseId: string }
    | { action: "list_cases"; limit?: number; offset?: number }
    | { action: "signed_evidence_url"; caseId: string; attachmentId: string };
};

export async function invokeCommand<K extends keyof Commands, T = unknown>(
  name: K,
  body: Commands[K],
  options?: { idempotencyKey?: string },
): Promise<T> {
  const { data, error } = await supabase.functions.invoke<Envelope<T>>(name, {
    body,
    headers: { "Idempotency-Key": options?.idempotencyKey ?? crypto.randomUUID() },
  });

  if (error) {
    if (!(error instanceof FunctionsHttpError)) {
      throw new CommandError("Esta acción aún no está disponible. Intenta más tarde.");
    }
    const res = error.context as Response;
    const payload: unknown = await res.json().catch(() => null);
    if (payload && typeof payload === "object" && "ok" in payload) {
      const envelope = payload as Envelope<T>;
      if (!envelope.ok) throw new CommandError(envelope.error.message, envelope.error.code);
    } else if (payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string") {
      throw new CommandError("No pudimos completar la acción.", payload.error);
    }
    throw new CommandError(res.status === 404
      ? "Esta acción aún no está disponible. Intenta más tarde."
      : "No pudimos completar la acción. Intenta de nuevo.");
  }

  if (!data?.ok) {
    if ((name === "confirm-completion" || name === "request-completion")
      && data && typeof data === "object") {
      return data as T;
    }
    throw new CommandError("No pudimos completar la acción. Intenta de nuevo.");
  }
  return data.data;
}
