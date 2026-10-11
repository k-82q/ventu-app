/**
 * Catálogo — proveedores desde Supabase. Complementa catalog.ts
 * con listado, detalle y perfil completo de maestro.
 */

import { supabase } from "@/lib/supabase";
import type { Provider, ProviderProfile, Review } from "./types";

type Row = Record<string, unknown>;

const toInitials = (name: string): string =>
  name.split(" ").slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

const abbreviateName = (full: string): string => {
  const parts = full.split(" ");
  return parts.length < 2 ? full : `${parts[0][0]}. ${parts[parts.length - 1]}`;
};

const DAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;

function computeNextSlot(rows: Row[]): Provider["nextSlot"] {
  if (!rows.length) return { label: "Sin disponibilidad", today: false };
  const now = new Date();
  const d = now.getDay();
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  let best: { gap: number; t: string; wd: number } | undefined;
  for (const r of rows) {
    let gap = ((r.weekday as number) - d + 7) % 7;
    const t = (r.start_time as string).slice(0, 5);
    if (gap === 0 && t <= hhmm) gap = 7;
    if (!best || gap < best.gap || (gap === best.gap && t < best.t))
      best = { gap, t, wd: r.weekday as number };
  }
  if (!best) return { label: "Sin disponibilidad", today: false };
  if (best.gap === 0) return { label: `Hoy ${best.t}`, today: true };
  if (best.gap === 1) return { label: `Mañana ${best.t}`, today: false };
  return { label: `${DAYS[best.wd]} ${best.t}`, today: false };
}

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
    nextSlot: slot,
  };
}

function buildProfileDetail(
  p: Row, pp: Row, creds: Row[] | null,
  svcs: Row[], revData: Row[], availData: Row[],
): ProviderProfile {
  const label = credLabel(creds);
  const verified = (creds ?? []).find((c) => c.status === "verified") as Row | undefined;
  const minPrice = svcs[0] ? Number(svcs[0].price_clp) : 0;
  const comuna = pp.comunas as Row | null;
  const credentialNote = verified
    ? `Instalador ${label} vigente${verified.verified_at ? `, validado el ${new Date(verified.verified_at as string).toLocaleDateString("es-CL")}` : ""}. Emite boleta de honorarios.`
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
    nextSlot: computeNextSlot(availData),
    credentialNote,
    stats: {
      services: (pp.completed_count as number) ?? 0,
      yearsActive: (pp.years_active as number) ?? 0,
      punctuality: pp.punctuality_pct != null ? `${pp.punctuality_pct}%` : "—",
    },
    services: svcs.map((s) => ({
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

/** Precio mínimo activo por proveedor, a partir de filas `services`. */
function minPriceByProvider(svcs: Row[]): Map<string, number> {
  const minPrices = new Map<string, number>();
  for (const s of svcs) {
    const price = Number(s.price_clp);
    const pid = s.provider_id as string;
    const cur = minPrices.get(pid);
    if (cur === undefined || price < cur) minPrices.set(pid, price);
  }
  return minPrices;
}

/** Perfiles + disponibilidad de un conjunto de proveedores ya resuelto. */
async function providersByIds(ids: string[], minPrices: Map<string, number>): Promise<Provider[]> {
  if (!ids.length) return [];

  const [profRes, availRes] = await Promise.all([
    supabase.from("profiles").select(PROF_SEL).in("id", ids),
    supabase.from("availability").select("provider_id, weekday, start_time").in("provider_id", ids),
  ]);
  if (profRes.error) throw new Error(`Proveedores: ${profRes.error.message}`);
  if (availRes.error) throw new Error(`Disponibilidad: ${availRes.error.message}`);

  const avail = new Map<string, { weekday: number; start_time: string }[]>();
  for (const a of availRes.data ?? []) {
    const pid = a.provider_id as string;
    if (!avail.has(pid)) avail.set(pid, []);
    avail.get(pid)!.push({ weekday: a.weekday as number, start_time: a.start_time as string });
  }
  return (profRes.data ?? []).map((p) => {
    const pid = p.id as string;
    const pp = p.provider_profiles as unknown as Row;
    return toProvider(
      p, pp, minPrices.get(pid) ?? 0,
      computeNextSlot(avail.get(pid) ?? []), p.provider_credentials as Row[],
    );
  });
}

export async function getProvidersByCategory(slug: string): Promise<Provider[]> {
  const { data: cat, error: catErr } = await supabase
    .from("categories").select("id")
    .eq("slug", slug).eq("is_active", true).maybeSingle();
  if (catErr) throw new Error(`Categoría: ${catErr.message}`);
  if (!cat) return [];

  const { data: svcs, error: svcErr } = await supabase
    .from("services").select("provider_id, price_clp")
    .eq("category_id", cat.id).eq("is_active", true);
  if (svcErr) throw new Error(`Servicios: ${svcErr.message}`);
  if (!svcs?.length) return [];

  const minPrices = minPriceByProvider(svcs);
  return providersByIds([...minPrices.keys()], minPrices);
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
    .from("services").select("provider_id, price_clp")
    .in("provider_id", [...candidateIds]).eq("is_active", true);
  if (svcErr) throw new Error(`Servicios: ${svcErr.message}`);
  if (!svcs?.length) return [];

  const minPrices = minPriceByProvider(svcs);
  return providersByIds([...minPrices.keys()], minPrices);
}

export async function getProvider(id: string): Promise<Provider | undefined> {
  const { data: p, error } = await supabase
    .from("profiles").select(PROF_SEL).eq("id", id).maybeSingle();
  if (error) throw new Error(`Proveedor: ${error.message}`);
  if (!p) return undefined;

  const [svcRes, availRes] = await Promise.all([
    supabase.from("services").select("price_clp")
      .eq("provider_id", id).eq("is_active", true).order("price_clp").limit(1),
    supabase.from("availability").select("weekday, start_time").eq("provider_id", id),
  ]);
  if (svcRes.error) throw new Error(`Servicios: ${svcRes.error.message}`);
  if (availRes.error) throw new Error(`Disponibilidad: ${availRes.error.message}`);

  const pp = p.provider_profiles as unknown as Row;
  const minPrice = svcRes.data?.[0] ? Number(svcRes.data[0].price_clp) : 0;
  return toProvider(
    p, pp, minPrice,
    computeNextSlot(availRes.data ?? []), p.provider_credentials as Row[],
  );
}

export async function getProviderProfile(
  id: string,
): Promise<ProviderProfile | undefined> {
  const { data: p, error } = await supabase
    .from("profiles").select(PROF_DETAIL_SEL).eq("id", id).maybeSingle();
  if (error) throw new Error(`Perfil proveedor: ${error.message}`);
  if (!p) return undefined;

  const [svcRes, revRes, availRes] = await Promise.all([
    supabase.from("services").select("title, price_clp, warranty_months")
      .eq("provider_id", id).eq("is_active", true).order("price_clp"),
    supabase.from("reviews").select("rating, comment, created_at, profiles!client_id(full_name)")
      .eq("provider_id", id).order("created_at", { ascending: false }).limit(5),
    supabase.from("availability").select("weekday, start_time").eq("provider_id", id),
  ]);
  if (svcRes.error) throw new Error(`Servicios: ${svcRes.error.message}`);
  if (revRes.error) throw new Error(`Reseñas: ${revRes.error.message}`);
  if (availRes.error) throw new Error(`Disponibilidad: ${availRes.error.message}`);

  return buildProfileDetail(
    p, p.provider_profiles as unknown as Row, p.provider_credentials as Row[],
    svcRes.data ?? [], revRes.data ?? [], availRes.data ?? [],
  );
}
