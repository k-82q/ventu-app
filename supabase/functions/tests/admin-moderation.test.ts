import { parseInput as parseUser } from "../admin-user-suspend/index.ts";
import { parseInput as parseService } from "../admin-service-active/index.ts";
import { requireActiveActor } from "../_shared/moderation.ts";

function assertThrows(action: () => unknown, message?: string) {
  try { action(); } catch (error) { if (!message || error instanceof Error && error.message.includes(message)) return; throw error; }
  throw new Error("Expected function to throw");
}
function assertEquals(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}
async function assertRejects(action: () => Promise<unknown>, message: string) {
  try { await action(); } catch (error) { if (error instanceof Error && error.message.includes(message)) return; throw error; }
  throw new Error("Expected promise to reject");
}

const id = "86000000-0000-4000-8000-000000000001";
const key = "obs74-test-1";

Deno.test("admin user command rejects actor spoofing", () => {
  assertThrows(() => parseUser({ targetId: id, suspended: true, reason: "x", actorId: id }, key), "Payload inválido");
});
Deno.test("admin user command requires a bounded reason and idempotency", () => {
  assertThrows(() => parseUser({ targetId: id, suspended: true, reason: "" }, key));
  assertThrows(() => parseUser({ targetId: id, suspended: true, reason: "x" }, null));
  assertThrows(() => parseUser({ targetId: id, suspended: 1, reason: "x" }, key));
});
Deno.test("admin service command accepts only UUID evidence references", () => {
  const input = parseService({ serviceId: id, isActive: false, reason: "policy", evidenceIds: [id] }, key);
  assertEquals(input.evidenceIds, [id]);
  assertThrows(() => parseService({ serviceId: id, isActive: false, reason: "policy", evidenceIds: ["https://evil.test/file"] }, key));
});
Deno.test("admin service command rejects missing evidence", () => {
  assertThrows(() => parseService({ serviceId: id, isActive: false, reason: "policy", evidenceIds: [] }, key));
});
Deno.test("missing profile fails closed", async () => {
  const db = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) } as never;
  await assertRejects(() => requireActiveActor(db, id), "habilitada");
});
