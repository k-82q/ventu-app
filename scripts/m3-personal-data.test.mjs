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

const { personalDataSchema } = await import("../src/features/account/personal-data.ts");

/* ── zod: nombre recortado, móvil normalizado a E.164, vacío = null. ── */
assert.deepEqual(
  personalDataSchema.parse({ fullName: "  Ana Pérez ", phone: "+56 9 1234 5678", rut: "1-9" }),
  { fullName: "Ana Pérez", phone: "+56912345678" },
  "RUT no viaja aunque llegue en el input",
);
assert.equal(personalDataSchema.parse({ fullName: "Ana Pérez", phone: "9 8765 4321" }).phone, "+56987654321");
assert.equal(personalDataSchema.parse({ fullName: "Ana Pérez", phone: "  " }).phone, null);
const bad = personalDataSchema.safeParse({ fullName: "A", phone: "+56 9 123" });
assert.deepEqual(
  bad.error.issues.map((i) => [i.path[0], i.message]),
  [["fullName", "Escribe tu nombre y apellido."], ["phone", "Faltan 5 dígitos para un móvil chileno."]],
);

/* ── Update: solo full_name y phone, sobre la fila propia. ── */
const calls = [];
globalThis.__supabase = {
  auth: { getUser: async () => ({ data: { user: { id: "u-1" } } }) },
  from: (table) => ({
    update: (patch) => ({ eq: async (col, val) => (calls.push({ table, patch, col, val }), { error: null }) }),
  }),
};
const { updatePersonalData } = await import("../src/api/account.ts");
await updatePersonalData({ fullName: "Ana Pérez", phone: null });
assert.deepEqual(calls, [{ table: "profiles", patch: { full_name: "Ana Pérez", phone: null }, col: "id", val: "u-1" }]);

console.log("M3 personal data: OK");
