/**
 * Franjas de disponibilidad del maestro — CRUD propio.
 * RLS: availability_select_auth (lectura pública), availability_insert_own,
 * availability_delete_own (provider_id = auth.uid()). Sin update: cambiar
 * una franja es borrar y crear otra (más simple, mismo resultado).
 */

import { supabase } from "@/lib/supabase";
import type { AvailabilitySlotInput, ProviderAvailabilitySlot } from "./provider-settings-types";

export async function getMyAvailability(): Promise<ProviderAvailabilitySlot[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { data, error } = await supabase
    .from("availability")
    .select("id, weekday, start_time, end_time")
    .eq("provider_id", user.id)
    .order("weekday")
    .order("start_time");
  if (error) throw new Error(`Disponibilidad: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id,
    weekday: r.weekday,
    startTime: (r.start_time as string).slice(0, 5),
    endTime: (r.end_time as string).slice(0, 5),
  }));
}

export async function createAvailabilitySlot(input: AvailabilitySlotInput): Promise<ProviderAvailabilitySlot> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { data, error } = await supabase
    .from("availability")
    .insert({
      provider_id: user.id,
      weekday: input.weekday,
      start_time: input.startTime,
      end_time: input.endTime,
    })
    .select("id, weekday, start_time, end_time")
    .single();
  if (error) throw new Error(`Disponibilidad: ${error.message}`);
  return {
    id: data.id,
    weekday: data.weekday,
    startTime: (data.start_time as string).slice(0, 5),
    endTime: (data.end_time as string).slice(0, 5),
  };
}

export async function deleteAvailabilitySlot(id: string): Promise<void> {
  const { error } = await supabase.from("availability").delete().eq("id", id);
  if (error) throw new Error(`Disponibilidad: ${error.message}`);
}
