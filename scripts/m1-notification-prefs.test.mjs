import assert from "node:assert/strict";
import { register } from "node:module";
import { MutationObserver, QueryClient } from "@tanstack/query-core";

/* Los imports de la app (alias `@/`, react-query) se resuelven a stubs que leen globalThis. */
const stubs = {
  "@/lib/supabase": "export const supabase = globalThis.__supabase;",
  "@/api/client": "export const setNotificationPref = (i) => globalThis.__setPref(i);",
  "@/api/profiles": "export const getUserRoles = () => [];",
  "@/providers/AuthProvider": "export const useAuth = () => ({});",
  "@/lib/auth": "export const changePassword = () => {}; export const requestPasswordChangeCode = () => {};",
  "@tanstack/react-query":
    "export const useQuery = (o) => o; export const useMutation = (o) => o;" +
    "export const useQueryClient = () => globalThis.__qc;",
};
register(`data:text/javascript,${encodeURIComponent(`
  const stubs = ${JSON.stringify(stubs)};
  export async function resolve(s, c, next) {
    return s in stubs ? { url: "stub:" + s, shortCircuit: true } : next(s, c);
  }
  export async function load(u, c, next) {
    return u.startsWith("stub:")
      ? { format: "module", source: stubs[u.slice(5)], shortCircuit: true }
      : next(u, c);
  }`)}`);

/* ── Upsert: profile_id/key/enabled y onConflict de la PK. ── */
const calls = [];
globalThis.__supabase = {
  auth: { getUser: async () => ({ data: { user: { id: "u-1" } } }) },
  from: (table) => ({ upsert: async (row, opts) => (calls.push({ table, row, opts }), { error: null }) }),
};
const { setNotificationPref } = await import("../src/api/notifications-api.ts");
await setNotificationPref({ key: "promotions", enabled: false });
assert.deepEqual(calls, [{
  table: "notification_prefs",
  row: { profile_id: "u-1", key: "promotions", enabled: false },
  opts: { onConflict: "profile_id,key" },
}]);

/* ── Rollback: la caché cambia al tiro y vuelve atrás si el upsert falla. ── */
const qc = (globalThis.__qc = new QueryClient());
qc.setQueryData(["notification-prefs"], [{ id: "promotions", enabled: true }]);
const enabled = () => qc.getQueryData(["notification-prefs"])[0].enabled;
let duringRequest;
globalThis.__setPref = async () => { duringRequest = enabled(); throw new Error("red caída"); };
const { useSetNotificationPref } = await import("../src/features/account/queries.ts");
const observer = new MutationObserver(qc, useSetNotificationPref());
await assert.rejects(observer.mutate({ key: "promotions", enabled: false }), /red caída/);
assert.equal(duringRequest, false, "update optimista antes de la respuesta");
assert.equal(enabled(), true, "rollback al valor previo");

console.log("M1 notification prefs: OK");
