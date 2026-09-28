/**
 * Comunas (RM, sembradas en 0005_seed) y qué maestros atienden cada una.
 * RLS: comunas_select_auth, provider_profiles_select_auth.
 */

import { supabase } from "@/lib/supabase";
import type { Comuna } from "./types";

export async function getComunas(): Promise<Comuna[]> {
  const { data, error } = await supabase.from("comunas").select("id, name").order("name");
  if (error) throw new Error(`Comunas: ${error.message}`);
  return (data ?? []).map((r) => ({ id: r.id as string, name: r.name as string }));
}

/** Ids de los maestros cuya comuna es `comunaId` (provider_profiles.comuna_id). */
export async function providerIdsInComuna(comunaId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("provider_profiles")
    .select("profile_id")
    .eq("comuna_id", comunaId);
  if (error) throw new Error(`Maestros por comuna: ${error.message}`);
  return (data ?? []).map((r) => r.profile_id as string);
}
