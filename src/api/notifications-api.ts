/**
 * Notificaciones y preferencias — lecturas desde Supabase.
 * RLS: notifications_select_own, notification_prefs_select_own/insert_own/update_own.
 */

import { supabase } from "@/lib/supabase";
import type { AppNotification, NotificationPref } from "./types";

const PREF_LABELS: Record<string, { label: string; description: string }> = {
  booking_updates: {
    label: "Actualizaciones de reserva",
    description: "Cuando cambie el estado de una contratación",
  },
  payment_alerts: {
    label: "Avisos de pago",
    description: "Confirmaciones, retenciones y liberaciones",
  },
  promotions: {
    label: "Promociones",
    description: "Ofertas y novedades del marketplace",
  },
  system: {
    label: "Sistema",
    description: "Mantenimiento y actualizaciones de la plataforma",
  },
};

export async function getNotifications(): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, kind, title, body, deeplink, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`Notificaciones: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id,
    kind: r.kind as AppNotification["kind"],
    title: r.title,
    body: r.body,
    deeplink: typeof r.deeplink === "string" ? r.deeplink : undefined,
    dateLabel: new Date(r.created_at).toLocaleDateString("es-CL", {
      day: "numeric", month: "short",
    }),
    unread: r.read_at === null,
  }));
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .is("read_at", null);
  if (error) throw new Error(`Notificación: ${error.message}`);
}

export async function getNotificationPrefs(): Promise<NotificationPref[]> {
  const { data, error } = await supabase
    .from("notification_prefs")
    .select("key, enabled");
  if (error) throw new Error(`Preferencias: ${error.message}`);

  const rows = data ?? [];
  const known = new Map(rows.map((r) => [r.key, r.enabled]));

  return Object.entries(PREF_LABELS).map(([key, meta]) => ({
    id: key,
    label: meta.label,
    description: meta.description,
    enabled: known.get(key) ?? true,
  }));
}

/** Upsert sobre la PK (profile_id, key); `profile_id` no tiene default. */
export async function setNotificationPref(input: { key: string; enabled: boolean }): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { error } = await supabase
    .from("notification_prefs")
    .upsert(
      { profile_id: user.id, key: input.key, enabled: input.enabled },
      { onConflict: "profile_id,key" },
    );
  if (error) throw new Error(`Preferencias: ${error.message}`);
}
