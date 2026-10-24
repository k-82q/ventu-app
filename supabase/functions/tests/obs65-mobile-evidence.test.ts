import {
  createEvidenceAttempt,
  evidenceError,
  fileKey,
  markEvidenceUploaded,
  runEvidenceAttempt,
  signedUploadParts,
} from "../../../src/features/support/evidence.ts";
import { shouldRefreshSupportCase } from "../../../src/features/support/foreground.ts";
import { caseCategoryLabel, caseEventLabel, caseStatusLabel } from "../../../src/features/support/labels.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("OBS-65 validates MIME and size", () => {
  assert(evidenceError({ name: "photo.jpg", type: "image/jpeg", size: 1 }) === undefined, "valid JPEG rejected");
  assert(evidenceError({ name: "photo.jpg", type: "image/jpeg", size: 10 * 1024 * 1024 + 1 }), "oversized file accepted");
  assert(evidenceError({ name: "photo.gif", type: "image/gif", size: 1 }), "unsupported MIME accepted");
});

Deno.test("OBS-65 preserves idempotent upload state and rejects replacement", () => {
  const file = { name: "photo.jpg", type: "image/jpeg", size: 20, lastModified: 4 };
  const attempt = createEvidenceAttempt("attempt-1");
  const key = fileKey(file);
  markEvidenceUploaded(attempt, 0, key, "staging-1");
  markEvidenceUploaded(attempt, 0, key, "staging-1");
  assert(attempt.uploaded[0] === true && attempt.stagingIds[0] === "staging-1", "retry changed upload state");
  try {
    markEvidenceUploaded(attempt, 0, "new", "staging-2");
    throw new Error("replacement accepted");
  } catch (error) {
    assert(error instanceof Error && error.message.includes("contenido"), "replacement error was not safe");
  }
});

Deno.test("OBS-65 retries case creation without repeating completed staging or upload", async () => {
  const attempt = createEvidenceAttempt("attempt-retry");
  const file = { name: "photo.jpg", type: "image/jpeg", size: 20, uri: "file:///photo.jpg" };
  let stagingRequests = 0;
  let uploads = 0;
  let creates = 0;
  const createKeys: string[] = [];
  const command = async (body: Record<string, unknown>, key: string) => {
    if (body.action === "request_staging") {
      stagingRequests += 1;
      return { stagingId: "staging-1", signedUploadUrl: "signed-1" };
    }
    creates += 1;
    createKeys.push(key);
    if (creates === 1) throw new Error("network");
    return { caseId: "case-1" };
  };
  const upload = async () => { uploads += 1; };
  const input = { bookingId: "booking-1", category: "quality", description: "Problema", files: [file], attempt };
  try { await runEvidenceAttempt(input, { command, upload }); } catch (error) { assert(error instanceof Error && error.message === "network", "first attempt did not fail as expected"); }
  assert(await runEvidenceAttempt(input, { command, upload }) === "case-1", "retry did not create the case");
  assert(stagingRequests === 1 && uploads === 1 && creates === 2, "retry repeated a completed operation");
  assert(createKeys.length === 2 && createKeys[0] === "attempt-retry" && createKeys[1] === "attempt-retry", "idempotency key changed");
});

Deno.test("OBS-65 stops retrying an expired staging attempt", async () => {
  const attempt = createEvidenceAttempt("attempt-expired");
  const file = { name: "photo.jpg", type: "image/jpeg", size: 20, uri: "file:///photo.jpg" };
  let stagingRequests = 0;
  const command = async (body: Record<string, unknown>) => {
    if (body.action === "request_staging") {
      stagingRequests += 1;
      return { stagingId: "staging-1", signedUploadUrl: "signed-1" };
    }
    throw { code: "STAGING_EXPIRED" };
  };
  const input = { bookingId: "booking-1", category: "quality", description: "Problema", files: [file], attempt };
  try { await runEvidenceAttempt(input, { command, upload: async () => undefined }); } catch { /* expected */ }
  try { await runEvidenceAttempt(input, { command, upload: async () => undefined }); } catch (error) {
    assert(error instanceof Error && error.message.includes("expiró"), "expired staging was not surfaced safely");
  }
  assert(stagingRequests === 1, "expired staging was requested again");
});

Deno.test("OBS-65 extracts a relative signed upload path", () => {
  const parts = signedUploadParts("https://supabase.test/storage/v1/object/upload/sign/case-attachments/staging/a/file.png?token=abc");
  assert(parts.path === "staging/a/file.png" && parts.token === "abc", "signed path was not parsed");
});

Deno.test("OBS-65 refreshes only on a real foreground transition", () => {
  assert(shouldRefreshSupportCase("background", "active"), "background return was not detected");
  assert(!shouldRefreshSupportCase("active", "active"), "duplicate active state triggered refresh");
});

Deno.test("OBS-65 presents support values in Spanish with safe fallbacks", () => {
  assert(caseCategoryLabel("quality") === "Calidad", "quality was not translated");
  assert(caseStatusLabel("open") === "Abierto", "open was not translated");
  assert(caseEventLabel("support_case_opened") === "Caso abierto", "case event was not translated");
  assert(caseCategoryLabel("unknown_category") === "Motivo no especificado", "unknown category leaked");
  assert(caseStatusLabel("unknown_status") === "Estado no disponible", "unknown status leaked");
  assert(caseEventLabel("unknown_event") === "Actualización del caso", "unknown event leaked");
});
