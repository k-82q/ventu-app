/**
 * Documentos legales publicados (OBS-96). RLS permite SELECT de filas
 * `status = 'published'` incluso a `anon` — se consultan antes del alta,
 * sin sesión todavía.
 */

import { supabase } from "@/lib/supabase";

export interface LegalDocument {
  slug: string;
  version: string;
  title: string;
  content: string;
}

export async function getPublishedLegalDocuments(): Promise<LegalDocument[]> {
  const { data, error } = await supabase
    .from("legal_documents")
    .select("slug, version, title, content, publication_order")
    .eq("status", "published")
    .order("slug");
  if (error) throw new Error(`Documentos legales: ${error.message}`);
  // Vigente por slug = la publicada con mayor publication_order (misma regla que auth-signup).
  const current = new Map<string, LegalDocument & { publication_order: number }>();
  for (const row of data ?? []) {
    const seen = current.get(row.slug);
    if (!seen || row.publication_order > seen.publication_order) current.set(row.slug, row);
  }
  return [...current.values()].map(({ slug, version, title, content }) => ({ slug, version, title, content }));
}
