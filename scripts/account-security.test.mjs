import assert from "node:assert/strict";
import { register } from "node:module";
import { AuthApiError } from "@supabase/supabase-js";

/* `./supabase`, `./commands` y `./push-notifications` de src/lib son stubs; `@/…` resuelve a src/…ts. */
const src = new URL("../src/", import.meta.url).href;
register(`data:text/javascript,${encodeURIComponent(`
  const STUBS = {
    "stub:supabase": "export const supabase = globalThis.__supabase;",
    "stub:commands": "export class CommandError extends Error {} export const invokeCommand = async () => ({});",
    "stub:push": "export const unregisterPushToken = async () => {};",
  };
  export async function resolve(s, c, next) {
    if (s === "./supabase" || s === "@/lib/supabase") return { url: "stub:supabase", shortCircuit: true };
    if (s === "./commands") return { url: "stub:commands", shortCircuit: true };
    if (s === "./push-notifications") return { url: "stub:push", shortCircuit: true };
    if (s.startsWith("./") && !/\\.\\w+$/.test(s)) return next(s + ".ts", c);
    return s.startsWith("@/") ? next(${JSON.stringify(src)} + s.slice(2) + ".ts", c) : next(s, c);
  }
  export async function load(u, c, next) {
    return STUBS[u] ? { format: "module", source: STUBS[u], shortCircuit: true } : next(u, c);
  }`)}`);

const calls = [];
let updateError = null;
let signOutError = null;
globalThis.__supabase = {
  auth: {
    reauthenticate: async () => (calls.push(["reauthenticate"]), { data: {}, error: updateError }),
    updateUser: async (attrs) => (calls.push(["updateUser", attrs]), { data: {}, error: updateError }),
    signOut: async (opts) => (calls.push(["signOut", opts]), { error: signOutError }),
  },
};
const apiError = (code, status = 422) => new AuthApiError(code, status, code);

const { requestPasswordChangeCode, changePassword } = await import("../src/lib/auth.ts");
const { authErrorCopy, AUTH_FLOW } = await import("../src/features/auth/messages.ts");
const { changePasswordSchema } = await import("../src/features/auth/schemas.ts");

/* ── Pedir código: reauthenticate() y nada más. ── */
await requestPasswordChangeCode();
assert.deepEqual(calls, [["reauthenticate"]]);
updateError = apiError("over_email_send_rate_limit", 429);
await assert.rejects(requestPasswordChangeCode(), { name: "AuthFailure", kind: "rate_limited" });

/* ── Feliz: updateUser con nonce y LUEGO cierra las otras sesiones. ── */
calls.length = 0; updateError = null;
assert.deepEqual(await changePassword("nueva-clave", "123456"), { otherSessionsClosed: true });
assert.deepEqual(calls, [["updateUser", { password: "nueva-clave", nonce: "123456" }], ["signOut", { scope: "others" }]]);

/* ── Error: código inválido o misma contraseña → tipados; no se cierra nada. ── */
for (const [code, kind] of [["reauthentication_not_valid", "invalid_code"], ["reauthentication_needed", "invalid_code"], ["same_password", "same_password"]]) {
  calls.length = 0; updateError = apiError(code);
  await assert.rejects(changePassword("nueva-clave", "000000"), { name: "AuthFailure", kind });
  assert.deepEqual(calls.map(([n]) => n), ["updateUser"], `${code}: no llama signOut`);
  assert.ok(authErrorCopy(await changePassword("x", "1").catch((e) => e), AUTH_FLOW.Login).title, `${kind}: tiene copy`);
}

/* ── Borde: la contraseña ya cambió aunque falle cerrar las otras sesiones → se informa, no se lanza. ── */
updateError = null; signOutError = apiError("unexpected_failure", 500);
assert.deepEqual(await changePassword("nueva-clave", "123456"), { otherSessionsClosed: false });

/* ── zod: código de 6 dígitos, mínimo de contraseña, confirmación igual. ── */
assert.deepEqual(changePasswordSchema.parse({ code: " 123456 ", password: "secreta1", confirm: "secreta1" }), { code: "123456", password: "secreta1", confirm: "secreta1" });
const bad = changePasswordSchema.safeParse({ code: "12a45", password: "abc", confirm: "abd" });
assert.deepEqual(bad.error.issues.map((i) => i.path[0]), ["code", "password", "confirm"]);

console.log("ok account-security");
