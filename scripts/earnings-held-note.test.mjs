import assert from "node:assert/strict";
import { register } from "node:module";

/* `@/lib/supabase` es un stub; el resto de `@/…` resuelve a src/…ts. */
const src = new URL("../src/", import.meta.url).href;
register(`data:text/javascript,${encodeURIComponent(`
  export async function resolve(s, c, next) {
    if (s === "@/lib/supabase") return { url: "stub:supabase", shortCircuit: true };
    return s.startsWith("@/") ? next(${JSON.stringify(src)} + s.slice(2) + ".ts", c) : next(s, c);
  }
  export async function load(u, c, next) {
    return u === "stub:supabase"
      ? { format: "module", source: "export const supabase = globalThis.__supabase;", shortCircuit: true }
      : next(u, c);
  }`)}`);

const held = (n) => Array.from({ length: n }, (_, i) => ({
  id: `b${i}`, payments: [{ status: "paid", provider_net: 1000, created_at: new Date().toISOString() }],
}));
const chain = (rows) => ({ select: () => ({ eq: async () => ({ data: rows, error: null }) }) });
let current;
globalThis.__supabase = { auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) }, from: () => chain(current) };
const { getEarnings } = await import("../src/api/maestro-earnings.ts");

/* Copy al usuario: singular/plural real, nunca «visita(s)». */
for (const [n, expected] of [[0, "Sin retenciones activas"], [1, "1 visita por liberar"], [2, "2 visitas por liberar"]]) {
  current = held(n);
  assert.equal((await getEarnings()).heldNote, expected);
}
console.log("ok earnings-held-note");
