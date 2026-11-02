import assert from "node:assert/strict";
import { register } from "node:module";
import { QueryClient } from "@tanstack/query-core";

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

/* Cualquier cadena de filtros termina en `maybeSingle()` sin fila: la reserva/perfil no existe o RLS la oculta. */
const chain = new Proxy({}, {
  get: (_, prop) => (prop === "maybeSingle" ? async () => ({ data: null, error: null }) : () => chain),
});
globalThis.__supabase = { from: () => chain };

const { getBooking } = await import("../src/api/bookings-api.ts");
const { getProvider, getProviderProfile } = await import("../src/api/catalog-providers.ts");
const { getCategoryBySlug } = await import("../src/api/catalog.ts");

/* TanStack Query v5 rechaza `undefined` como dato resuelto; "no existe" debe llegar como `null`. */
const cases = [
  ["getBooking", () => getBooking("b-404")],
  ["getProvider", () => getProvider("p-404")],
  ["getProviderProfile", () => getProviderProfile("p-404")],
  ["getCategoryBySlug", () => getCategoryBySlug("no-existe")],
];
const failures = [];
for (const [name, queryFn] of cases) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await qc.fetchQuery({ queryKey: [name], queryFn }).then(
    (data) => data === null || failures.push(`${name}: resolvió ${data}`),
    (error) => failures.push(`${name}: ${error.message}`),
  );
}
assert.deepEqual(failures, []);

console.log("maybeSingle → null: OK");
