/**
 * Catálogo — proveedores desde Supabase. Complementa catalog.ts
 * con listado, detalle y perfil completo de maestro.
 */

import { supabase } from "@/lib/supabase";
import type { Provider, ProviderProfile, Review } from "./types";

type Row = Record<string, unknown>;

const PENDING_AVAILABILITY = {
  label: "Consultando disponibilidad",
  today: false,
} as const;

const toInitials = (name: string): string =>
  name.split(" ").slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

const abbreviateName = (full: string): string => {
  const parts = full.split(" ");
  return parts.length < 2 ? full : `${parts[0][0]}. ${parts[parts.length - 1]}`;
};

function credLabel(creds: Row[] | null): string | undefined {
  const c = (creds ?? []).find((x) => x.status === "verified");
  if (!c) return undefined;
  return `${c.kind} ${(c.class_label as string | null) ?? ""}`.trim();
}

function toProvider(
  p: Row, pp: Row, priceClp: number,
  slot: Provider["nextSlot"], creds: Row[] | null,
): Provider {
  const comuna = pp.comunas as Row | null;
  return {
    id: p.id as string,
    name: p.full_name as string,
    initials: toInitials(p.full_name as string),
    trade: (pp.trade as string) ?? "",
    comuna: (comuna?.name as string) ?? "",
    rating: Number(pp.avg_rating ?? 0),
    reviewCount: (pp.rating_count as number) ?? 0,
    credential: credLabel(creds),
    visitPriceClp: priceClp,
    availabilityServiceId: undefined,
    availabilityState: "loading",
    nextSlot: slot,
  };
}

function buildProfileDetail(
  p: Row, pp: Row, creds: Row[] | null,
  svcs: Row[], revData: Row[], nextSlot: Provider["nextSlot"],
): ProviderProfile {
  const label = credLabel(creds);
  const verified = (creds ?? []).find((c) => c.status === "verified") as Row | undefined;
  const minPrice = svcs[0] ? Number(svcs[0].price_clp) : 0;
  const comuna = pp.comunas as Row | null;
  const credentialNote = verified
    ? `Credencial ${label} vigente${verified.verified_at ? `, validada el ${new Date(verified.verified_at as string).toLocaleDateString("es-CL")}` : ""}.`
    : "Sin credencial verificada aún.";
  const reviews: Review[] = revData.map((r) => {
    const client = r.profiles as Row | null;
    return {
      rating: r.rating as number,
      author: client?.full_name ? abbreviateName(client.full_name as string) : "Anónimo",
      period: new Date(r.created_at as string).toLocaleDateString("es-CL", { month: "long" }),
      body: (r.comment as string) ?? "",
    };
  });
  return {
    id: p.id as string, name: p.full_name as string,
    initials: toInitials(p.full_name as string),
    trade: (pp.trade as string) ?? "", comuna: (comuna?.name as string) ?? "",
    rating: Number(pp.avg_rating ?? 0), reviewCount: (pp.rating_count as number) ?? 0,
    credential: label, visitPriceClp: minPrice,
    nextSlot,
    credentialNote,
    stats: {
      services: (pp.completed_count as number) ?? 0,
      yearsActive: (pp.years_active as number) ?? 0,
      punctuality: pp.punctuality_pct != null ? `${pp.punctuality_pct}%` : "—",
    },
    services: svcs.map((s) => ({
      id: s.id as string,
      name: s.title as string, priceClp: Number(s.price_clp),
      note: (s.warranty_months as number) > 0 ? `Garantía de ${s.warranty_months} meses` : "",
    })),
    photoCount: 0,
    reviews,
  };
}

const PROF_SEL = // provider_credentials tiene 2 FK a profiles: hay que nombrar la columna.
  "id, full_name, provider_profiles!inner(trade, avg_rating, rating_count, comunas(name)), provider_credentials!provider_id(kind, class_label, status)";

const PROF_DETAIL_SEL =
  "id, full_name, provider_profiles!inner(trade, avg_rating, rating_count, years_active, completed_count, punctuality_pct, comunas(name)), provider_credentials!provider_id(kind, class_label, status, verified_at)";

/** Servicio activo más barato por proveedor, a partir de filas `services`. */
function minServiceByProvider(svcs: Row[]): Map<string, { id: string; price: number }> {
  const minServices = new Map<string, { id: string; price: number }>();
  for (const s of svcs) {
    const price = Number(s.price_clp);
    const pid = s.provider_id as string;
    const cur = minServices.get(pid);
    if (!cur || price < cur.price) minServices.set(pid, { id: s.id as string, price });
  }
  return minServices;
}

/** Perfiles + próxima franja real (OBS-34, vía RPC) de un conjunto de proveedores ya resuelto. */
async function providersByIds(
  ids: string[],
  minServices: Map<string, { id: string; price: number }>,
): Promise<Provider[]> {
  if (!ids.length) return [];

  const profRes = await supabase.from("profiles").select(PROF_SEL).in("id", ids);
  if (profRes.error) throw new Error(`Proveedores: ${profRes.error.message}`);
  return Promise.all((profRes.data ?? []).map(async (p) => {
    const pid = p.id as string;
    const pp = p.provider_profiles as unknown as Row;
    const service = minServices.get(pid)!;
    return {
      ...toProvider(p, pp, service.price, PENDING_AVAILABILITY, p.provider_credentials as Row[]),
      availabilityServiceId: service.id,
    };
  }));
}

export async function getProvidersByCategory(slug: string): Promise<Provider[]> {
  const { data: cat, error: catErr } = await supabase
    .from("categories").select("id")
    .eq("slug", slug).eq("is_active", true).maybeSingle();
  if (catErr) throw new Error(`Categoría: ${catErr.message}`);
  if (!cat) return [];

  const { data: svcs, error: svcErr } = await supabase
    .from("services").select("id, provider_id, price_clp")
    .eq("category_id", cat.id).eq("is_active", true);
  if (svcErr) throw new Error(`Servicios: ${svcErr.message}`);
  if (!svcs?.length) return [];

  const minServices = minServiceByProvider(svcs);
  return providersByIds([...minServices.keys()], minServices);
}

/**
 * Busca maestros por oficio, nombre o título de servicio. Decisión de
 * producto: sin índice de texto completo (pg_trgm) todavía, así que es
 * `ilike` simple sobre tres columnas — suficiente para el catálogo actual
 * y fácil de reemplazar después sin tocar la pantalla de resultados.
 */
export async function searchProviders(query: string): Promise<Provider[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const like = `%${q}%`;

  const [svcMatch, tradeMatch, nameMatch] = await Promise.all([
    supabase.from("services").select("provider_id").eq("is_active", true).ilike("title", like),
    supabase.from("provider_profiles").select("profile_id").ilike("trade", like),
    supabase.from("profiles").select("id").eq("is_provider", true).ilike("full_name", like),
  ]);
  if (svcMatch.error) throw new Error(`Búsqueda: ${svcMatch.error.message}`);
  if (tradeMatch.error) throw new Error(`Búsqueda: ${tradeMatch.error.message}`);
  if (nameMatch.error) throw new Error(`Búsqueda: ${nameMatch.error.message}`);

  const candidateIds = new Set<string>();
  for (const r of svcMatch.data ?? []) candidateIds.add(r.provider_id as string);
  for (const r of tradeMatch.data ?? []) candidateIds.add(r.profile_id as string);
  for (const r of nameMatch.data ?? []) candidateIds.add(r.id as string);
  if (!candidateIds.size) return [];

  const { data: svcs, error: svcErr } = await supabase
    .from("services").select("id, provider_id, price_clp")
    .in("provider_id", [...candidateIds]).eq("is_active", true);
  if (svcErr) throw new Error(`Servicios: ${svcErr.message}`);
  if (!svcs?.length) return [];

  const minServices = minServiceByProvider(svcs);
  return providersByIds([...minServices.keys()], minServices);
}

export async function getProvider(id: string, serviceId?: string): Promise<Provider | undefined> {
  const { data: p, error } = await supabase
    .from("profiles").select(PROF_SEL).eq("id", id).maybeSingle();
  if (error) throw new Error(`Proveedor: ${error.message}`);
  if (!p) return undefined;

  let svcQuery = supabase.from("services").select("id, title, price_clp")
    .eq("provider_id", id).eq("is_active", true);
  if (serviceId) svcQuery = svcQuery.eq("id", serviceId);
  const svcRes = await svcQuery.order("price_clp").limit(1);
  if (svcRes.error) throw new Error(`Servicios: ${svcRes.error.message}`);

  const pp = p.provider_profiles as unknown as Row;
  const service = svcRes.data?.[0];
  const result = toProvider(
    p, pp, service ? Number(service.price_clp) : 0,
    PENDING_AVAILABILITY,
    p.provider_credentials as Row[],
  );
  result.availabilityServiceId = service?.id;
  result.availabilityState = service ? "loading" : "empty";
  if (!service) result.nextSlot = { label: "Sin horarios disponibles", today: false };
  return service ? { ...result, selectedServiceName: service.title as string } : result;
}

export async function getProviderProfile(
  id: string,
): Promise<ProviderProfile | undefined> {
  const { data: p, error } = await supabase
    .from("profiles").select(PROF_DETAIL_SEL).eq("id", id).maybeSingle();
  if (error) throw new Error(`Perfil proveedor: ${error.message}`);
  if (!p) return undefined;

  const [svcRes, revRes] = await Promise.all([
    supabase.from("services").select("id, title, price_clp, warranty_months")
      .eq("provider_id", id).eq("is_active", true).order("price_clp"),
    supabase.from("reviews").select("rating, comment, created_at, profiles!client_id(full_name)")
      .eq("provider_id", id).order("created_at", { ascending: false }).limit(5),
  ]);
  if (svcRes.error) throw new Error(`Servicios: ${svcRes.error.message}`);
  if (revRes.error) throw new Error(`Reseñas: ${revRes.error.message}`);
  const firstService = svcRes.data?.[0];

  const result = buildProfileDetail(
    p, p.provider_profiles as unknown as Row, p.provider_credentials as Row[],
    svcRes.data ?? [], revRes.data ?? [],
    PENDING_AVAILABILITY,
  );
  result.availabilityServiceId = firstService?.id as string | undefined;
  result.availabilityState = firstService ? "loading" : "empty";
  if (!firstService) result.nextSlot = { label: "Sin horarios disponibles", today: false };
  return result;
}
