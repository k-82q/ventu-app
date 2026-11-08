import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

/* `@/lib/supabase` se resuelve a un stub que lee globalThis. */
register(`data:text/javascript,${encodeURIComponent(`
  export async function resolve(s, c, next) {
    return s === "@/lib/supabase" ? { url: "stub:supabase", shortCircuit: true } : next(s, c);
  }
  export async function load(u, c, next) {
    return u === "stub:supabase"
      ? { format: "module", source: "export const supabase = globalThis.__supabase;", shortCircuit: true }
      : next(u, c);
  }`)}`);

let response;
globalThis.__supabase = {
  from: () => ({ select: () => ({ eq: () => ({ order: async () => response }) }) }),
};
const { getPublishedLegalDocuments } = await import("../src/api/legal.ts");

/* ── Listado. ── */
const terms = { slug: "terms", version: "1.0", title: "Términos y Condiciones", content: "Texto" };
response = { data: [terms], error: null };
assert.deepEqual(await getPublishedLegalDocuments(), [terms]);

/* ── Dos versiones publicadas de un slug: solo la vigente (mayor publication_order). ── */
const privacy = { slug: "privacy", version: "1.0", title: "Privacidad", content: "Texto" };
const terms2 = { ...terms, version: "2.0", content: "Texto nuevo" };
response = {
  data: [
    { ...privacy, publication_order: 2 },
    { ...terms, publication_order: 1 },
    { ...terms2, publication_order: 3 },
  ],
  error: null,
};
assert.deepEqual(await getPublishedLegalDocuments(), [privacy, terms2]);

/* ── Vacío: nada publicado todavía. ── */
response = { data: null, error: null };
assert.deepEqual(await getPublishedLegalDocuments(), []);

/* ── Error de red: supabase-js lo devuelve en `error`, no lanza. ── */
response = { data: null, error: { message: "TypeError: fetch failed" } };
await assert.rejects(getPublishedLegalDocuments(), /Documentos legales: TypeError: fetch failed/);

/* ── La pantalla lee los documentos reales y cubre los tres estados. ── */
const screen = readFileSync(new URL("../src/app/(app)/cuenta/documentos.tsx", import.meta.url), "utf8");
assert.match(screen, /useLegalDocuments\(\)/);
assert.match(screen, /docs\.isError/);
assert.match(screen, /docs\.data\?\.length === 0/);
assert.match(screen, /<LegalDocumentSheet/);
assert.doesNotMatch(screen, /se abrirá en la web/);

console.log("M2 legal documents: OK");
