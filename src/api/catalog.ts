/**
 * Catálogo — categorías y servicios desde Supabase.
 * RLS: authenticated puede SELECT catálogo completo.
 * `comunaId` opcional acota a los maestros que atienden esa comuna;
 * sin él (o null) se devuelve todo el catálogo.
 */

import { supabase } from "@/lib/supabase";
import { providerIdsInComuna } from "./comunas";
import type { Category, FeaturedService, Service } from "./types";

// ── Categorías ────────────────────────────────────────────────

export async function getCategories(comunaId?: string | null): Promise<Category[]> {
  const providerIds = comunaId ? await providerIdsInComuna(comunaId) : null;
  let svcQuery = supabase.from("services").select("category_id, provider_id").eq("is_active", true);
  if (providerIds) svcQuery = svcQuery.in("provider_id", providerIds);

  const [catRes, svcRes] = await Promise.all([
    supabase.from("categories").select("id, slug, name, icon").eq("is_active", true).order("name"),
    svcQuery,
  ]);
  if (catRes.error) throw new Error(`Categorías: ${catRes.error.message}`);
  if (svcRes.error) throw new Error(`Servicios: ${svcRes.error.message}`);

  const sets = new Map<string, Set<string>>();
  for (const s of svcRes.data ?? []) {
    if (!sets.has(s.category_id)) sets.set(s.category_id, new Set());
    sets.get(s.category_id)!.add(s.provider_id);
  }

  return (catRes.data ?? []).map((c) => ({
    id: c.id as string,
    slug: c.slug as string,
    name: c.name as string,
    icon: c.icon as Category["icon"],
    providerCount: sets.get(c.id as string)?.size ?? 0,
  }));
}

export async function getCategoryBySlug(
  slug: string,
): Promise<Category | undefined> {
  const { data: cat, error } = await supabase
    .from("categories")
    .select("id, slug, name, icon")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error(`Categoría: ${error.message}`);
  if (!cat) return undefined;

  const { data: svcs, error: e2 } = await supabase
    .from("services")
    .select("provider_id")
    .eq("category_id", cat.id)
    .eq("is_active", true);
  if (e2) throw new Error(`Conteo proveedores: ${e2.message}`);

  return {
    id: cat.id,
    slug: cat.slug,
    name: cat.name,
    icon: cat.icon as Category["icon"],
    providerCount: new Set((svcs ?? []).map((s) => s.provider_id as string)).size,
  };
}

// ── Servicios ─────────────────────────────────────────────────

function mapService(s: Record<string, unknown>): Service {
  return {
    id: s.id as string,
    categoryId: s.category_id as string,
    title: s.title as string,
    warrantyMonths: s.warranty_months as number,
    completedCount: 0,
    priceClp: Number(s.price_clp),
  };
}

export async function getServicesByCategory(
  categoryId: string,
): Promise<Service[]> {
  const { data, error } = await supabase
    .from("services")
    .select("id, category_id, title, warranty_months, price_clp")
    .eq("category_id", categoryId)
    .eq("is_active", true)
    .order("title");
  if (error) throw new Error(`Servicios: ${error.message}`);
  return (data ?? []).map(mapService);
}

const FEATURED_SELECT =
  "id, category_id, title, warranty_months, price_clp, categories!inner(icon, slug)";

function mapFeatured(s: Record<string, unknown>): FeaturedService {
  const cat = s.categories as Record<string, unknown> | null;
  return {
    ...mapService(s),
    categoryIcon: (cat?.icon ?? "wrench") as Category["icon"],
    categorySlug: (cat?.slug ?? "") as string,
  };
}

export async function getFeaturedServices(
  comunaId?: string | null,
): Promise<FeaturedService[]> {
  const providerIds = comunaId ? await providerIdsInComuna(comunaId) : null;
  if (providerIds?.length === 0) return [];

  let query = supabase.from("services").select(FEATURED_SELECT).eq("is_active", true);
  if (providerIds) query = query.in("provider_id", providerIds);
  const { data, error } = await query.limit(4);
  if (error) throw new Error(`Servicios destacados: ${error.message}`);
  return (data ?? []).map((s) => mapFeatured(s as Record<string, unknown>));
}

/** `%` y `_` del usuario se buscan literales, no como comodines de ilike. */
const escapeLike = (term: string): string => term.replace(/[\\%_]/g, (m) => `\\${m}`);

/** Servicios activos cuyo título contiene `term` (ilike), con la comuna opcional. */
export async function searchServices(
  term: string,
  comunaId?: string | null,
): Promise<FeaturedService[]> {
  const needle = term.trim();
  if (!needle) return [];
  const providerIds = comunaId ? await providerIdsInComuna(comunaId) : null;
  if (providerIds?.length === 0) return [];

  let query = supabase
    .from("services")
    .select(FEATURED_SELECT)
    .eq("is_active", true)
    .ilike("title", `%${escapeLike(needle)}%`);
  if (providerIds) query = query.in("provider_id", providerIds);
  const { data, error } = await query.order("title").limit(30);
  if (error) throw new Error(`Búsqueda: ${error.message}`);
  return (data ?? []).map((s) => mapFeatured(s as Record<string, unknown>));
}
