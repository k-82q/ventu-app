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
    .select("slug, version, title, content")
    .eq("status", "published")
    .order("slug");
  if (error) throw new Error(`Documentos legales: ${error.message}`);
  return data ?? [];
}
