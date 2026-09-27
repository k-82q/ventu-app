/**
 * Lecturas de `profiles` contra Supabase (RLS: cada usuario lee su fila).
 * Primer recurso servido por Supabase real; el resto sigue en client.ts
 * con mocks hasta OBS-31.
 */

import { supabase } from "@/lib/supabase";
import type { UserRoles } from "./types";

export async function getUserRoles(userId: string): Promise<UserRoles> {
  const { data, error } = await supabase
    .from("profiles")
    .select("is_provider, is_admin")
    .eq("id", userId)
    .single();
  if (error) throw new Error(`No se pudieron leer los roles: ${error.message}`, { cause: error });
  return { isProvider: data.is_provider === true, isAdmin: data.is_admin === true };
}
