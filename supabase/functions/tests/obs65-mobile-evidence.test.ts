import {
  createEvidenceAttempt,
  evidenceError,
  fileKey,
  markEvidenceUploaded,
  signedUploadParts,
} from "../../../src/features/support/evidence.ts";
import { shouldRefreshSupportCase } from "../../../src/features/support/foreground.ts";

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

Deno.test("OBS-65 extracts a relative signed upload path", () => {
  const parts = signedUploadParts("https://supabase.test/storage/v1/object/upload/sign/case-attachments/staging/a/file.png?token=abc");
  assert(parts.path === "staging/a/file.png" && parts.token === "abc", "signed path was not parsed");
});

Deno.test("OBS-65 refreshes only on a real foreground transition", () => {
  assert(shouldRefreshSupportCase("background", "active"), "background return was not detected");
  assert(!shouldRefreshSupportCase("active", "active"), "duplicate active state triggered refresh");
});
