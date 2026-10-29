import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { QueryClient, onlineManager } from "@tanstack/query-core";
import {
  SERVICE_DRAFT_VERSION,
  sanitizeServiceDraft,
  serviceDraftPayload,
} from "../src/features/connectivity/service-draft-policy.ts";
import { runWhenOnline } from "../src/features/connectivity/offline-action.ts";
import { createDraftWriteGuard } from "../src/features/connectivity/draft-write-guard.ts";

assert.deepEqual(
  sanitizeServiceDraft({
    version: SERVICE_DRAFT_VERSION,
    categoryId: "plomeria",
    warrantyMonths: 6,
    updatedAt: "2026-10-28T12:00:00.000Z",
  }),
  { categoryId: "plomeria", warrantyMonths: 6 },
);
assert.equal(
  sanitizeServiceDraft({
    version: SERVICE_DRAFT_VERSION,
    categoryId: "plomeria",
    title: "Dirección de mi casa",
  }),
  null,
);
for (const key of ["otp", "payment", "address", "evidence", "secret", "password"]) {
  assert.equal(
    sanitizeServiceDraft({ version: SERVICE_DRAFT_VERSION, [key]: "private" }),
    null,
    `rejects ${key}`,
  );
}
assert.equal(
  sanitizeServiceDraft({
    version: SERVICE_DRAFT_VERSION,
    categoryId: "plomeria",
    priceClp: 25000,
  }),
  null,
);
const payload = serviceDraftPayload({ categoryId: "plomeria", warrantyMonths: 0 });
assert.deepEqual(
  { version: payload.version, categoryId: payload.categoryId, warrantyMonths: payload.warrantyMonths },
  { version: SERVICE_DRAFT_VERSION, categoryId: "plomeria", warrantyMonths: 0 },
);
assert.match(payload.updatedAt, /^\d{4}-\d{2}-\d{2}T/);

let sent = 0;
await assert.rejects(
  runWhenOnline(async () => false, async () => { sent += 1; }),
  /conexión/i,
);
assert.equal(sent, 0);
assert.equal(await runWhenOnline(async () => true, async () => { sent += 1; return "ok"; }), "ok");
assert.equal(sent, 1);

for (const file of [
  "src/features/booking/queries.ts",
  "src/features/booking/payment-queries.ts",
  "src/features/support/queries.ts",
]) {
  const source = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
  assert.match(source, /runOnlineAction/);
  assert.match(source, /retry: false/);
  assert.match(source, /networkMode:\s*["']always/);
}

let apiCalls = 0;
const client = new QueryClient();
onlineManager.setOnline(false);
const offlineMutation = client.getMutationCache().build(client, {
  mutationFn: () => runWhenOnline(async () => false, async () => { apiCalls += 1; }),
  networkMode: "always",
  retry: false,
});
await assert.rejects(offlineMutation.execute(), /conexión/i);
assert.equal(apiCalls, 0);
onlineManager.setOnline(true);
assert.equal(apiCalls, 0);
const onlineMutation = client.getMutationCache().build(client, {
  mutationFn: () => runWhenOnline(async () => true, async () => { apiCalls += 1; }),
  networkMode: "always",
  retry: false,
});
await onlineMutation.execute();
assert.equal(apiCalls, 1);

const values = new Map();
let releaseOldWrite;
const writeGuard = createDraftWriteGuard(
  async (key, value) => {
    if (value === "old") await new Promise((resolve) => { releaseOldWrite = resolve; });
    values.set(key, value);
  },
  async (key) => { values.delete(key); },
);
const pendingWrite = writeGuard.write("service:user-1", "old");
await new Promise((resolve) => setTimeout(resolve, 0));
const clearAfterOld = writeGuard.clear("service:user-1");
releaseOldWrite();
await Promise.all([pendingWrite, clearAfterOld]);
assert.equal(values.has("service:user-1"), false);

const pendingWriteWithNewValue = writeGuard.write("service:user-1", "old");
await new Promise((resolve) => setTimeout(resolve, 0));
const clearBeforeNewValue = writeGuard.clear("service:user-1");
const newValue = writeGuard.write("service:user-1", "new");
releaseOldWrite();
await Promise.all([pendingWriteWithNewValue, clearBeforeNewValue, newValue]);
assert.equal(values.get("service:user-1"), "new");

const blockedUserOne = writeGuard.write("service:user-1", "old");
await new Promise((resolve) => setTimeout(resolve, 0));
const pendingOtherUser = writeGuard.write("service:user-2", "other");
await pendingOtherUser;
assert.equal(values.get("service:user-2"), "other");
releaseOldWrite();
await blockedUserOne;

let failWrite = true;
const recoveringGuard = createDraftWriteGuard(
  async (key, value) => {
    if (failWrite) throw new Error("storage unavailable");
    values.set(key, value);
  },
  async (key) => { values.delete(key); },
);
await assert.rejects(recoveringGuard.write("service:user-3", "failed"), /storage unavailable/);
failWrite = false;
await recoveringGuard.write("service:user-3", "recovered");
assert.equal(values.get("service:user-3"), "recovered");

console.log("OBS-70 offline assertions: OK");
