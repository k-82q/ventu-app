/**
 * Servicios publicados por el maestro — CRUD propio.
 * RLS: services_select_auth (lectura pública), services_insert_own,
 * services_update_own, services_delete_own (provider_id = auth.uid()).
 */

import { supabase } from "@/lib/supabase";
import type { ManagedService } from "./provider-settings-types";

type Row = Record<string, unknown>;

function mapManaged(r: Row): ManagedService {
  const cat = r.categories as Row | null;
  return {
    id: r.id as string,
    categoryId: r.category_id as string,
    categoryName: (cat?.name as string) ?? "",
    title: r.title as string,
    priceClp: Number(r.price_clp),
    warrantyMonths: r.warranty_months as number,
    isActive: r.is_active as boolean,
  };
}

export async function getMyServices(): Promise<ManagedService[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { data, error } = await supabase
    .from("services")
    .select("id, category_id, title, price_clp, warranty_months, is_active, categories(name)")
    .eq("provider_id", user.id)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Servicios: ${error.message}`);
  return (data ?? []).map((r) => mapManaged(r as unknown as Row));
}

export interface CreateServiceInput {
  categoryId: string;
  title: string;
  priceClp: number;
  warrantyMonths: number;
}

export async function createService(input: CreateServiceInput): Promise<ManagedService> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { data, error } = await supabase
    .from("services")
    .insert({
      provider_id: user.id,
      category_id: input.categoryId,
      title: input.title.trim(),
      price_clp: input.priceClp,
      warranty_months: input.warrantyMonths,
    })
    .select("id, category_id, title, price_clp, warranty_months, is_active, categories(name)")
    .single();
  if (error) throw new Error(`Servicios: ${error.message}`);
  return mapManaged(data as unknown as Row);
}

/** Activar/pausar un servicio publicado. No borra su historial de reservas. */
export async function setServiceActive(input: { id: string; isActive: boolean }): Promise<void> {
  const { error } = await supabase
    .from("services")
    .update({ is_active: input.isActive })
    .eq("id", input.id);
  if (error) throw new Error(`Servicios: ${error.message}`);
}

export async function deleteService(id: string): Promise<void> {
  const { error } = await supabase.from("services").delete().eq("id", id);
  if (error) throw new Error(`Servicios: ${error.message}`);
}
