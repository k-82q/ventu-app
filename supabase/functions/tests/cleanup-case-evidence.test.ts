import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { cleanupExpiredEvidence } from "../cleanup-case-evidence/index.ts";

Deno.test("deletes Storage objects before finalizing only their unassociated metadata", async () => {
  const calls: string[] = [];
  const result = await cleanupExpiredEvidence({
    rpc: (name) => {
      calls.push(name);
      return Promise.resolve(name === "cleanup_case_evidence_staging"
        ? { data: [{ path: "staging/expired" }], error: null }
        : { data: [{ path: "staging/expired" }], error: null });
    },
    remove: (paths) => {
      calls.push(`remove:${paths.join(",")}`);
      return Promise.resolve({ data: paths, error: null });
    },
  });
  assertEquals(result, { requested: ["staging/expired"], deleted: ["staging/expired"] });
  assertEquals(calls, ["cleanup_case_evidence_staging", "remove:staging/expired", "finalize_case_evidence_cleanup"]);
});

Deno.test("keeps cleanup metadata retryable when Storage deletion fails", async () => {
  await assertRejects(
    () => cleanupExpiredEvidence({
      rpc: () => Promise.resolve({ data: [{ path: "staging/expired" }], error: null }),
      remove: () => Promise.resolve({ data: null, error: new Error("storage unavailable") }),
    }),
    Error,
    "STORAGE_CLEANUP_FAILED",
  );
});
