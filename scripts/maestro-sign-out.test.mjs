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

const { runSignOut, SIGN_OUT_FAILED } = await import("../src/features/auth/sign-out.ts");

/* Registra el estado del botón en cada cambio y lo que vio la UI. */
function harness(signOut) {
  const states = [];
  const errors = [];
  let calls = 0;
  const run = runSignOut({
    signOut: () => (calls++, signOut()),
    setLeaving: (v) => states.push(v),
    onError: (msg) => errors.push(msg),
  });
  return { run, states, errors, calls: () => calls };
}

/* ── Feliz: llama a signOut y el botón queda deshabilitado mientras dura. ── */
let release;
const ok = harness(() => new Promise((r) => (release = r)));
await Promise.resolve();
assert.equal(ok.calls(), 1, "signOut se llama una vez");
assert.deepEqual(ok.states, [true], "deshabilitado antes de que signOut resuelva");
release();
await ok.run;
assert.deepEqual(ok.states, [true], "al salir no se re-habilita: la pantalla se desmonta");
assert.deepEqual(ok.errors, []);

/* ── Error: se muestra al usuario y el botón vuelve a estar disponible. ── */
const fail = harness(async () => { throw new Error("network down"); });
await fail.run;
assert.deepEqual(fail.states, [true, false], "no se queda en «Cerrando sesión…»");
assert.deepEqual(fail.errors, [SIGN_OUT_FAILED]);

/* ── Borde: un rechazo que no es Error se trata igual. ── */
const odd = harness(() => Promise.reject("boom"));
await odd.run;
assert.deepEqual(odd.states, [true, false]);
assert.deepEqual(odd.errors, [SIGN_OUT_FAILED]);

console.log("Maestro sign-out: OK");
