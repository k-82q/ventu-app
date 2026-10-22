import { CommandError, invokeCommand } from "@/lib/commands";
import { supabase } from "@/lib/supabase";
import {
  createEvidenceAttempt,
  evidenceError,
  fileKey,
  markEvidenceUploaded,
  signedUploadParts,
  type EvidenceAttempt,
  type EvidenceFile,
} from "@/features/support/evidence";

export type CaseCategory = "absence" | "quality" | "billing" | "cancellation" | "security";

export type SupportCase = {
  caseId: string;
  bookingId: string;
  category: CaseCategory;
  description: string;
  status: string;
  payoutHold: boolean;
  createdAt: string;
  messages: { messageId: string; authorId: string; body: string; createdAt: string }[];
  attachments: { attachmentId: string; messageId: string; mime: string; size: number; createdAt: string }[];
  events: { eventId: string; actorId: string; type: string; createdAt: string }[];
};


type SupportCommandResult = {
  action: string;
  stagingId?: string;
  signedUploadUrl?: string;
  caseId?: string;
  case?: SupportCase;
  signedUrl?: string;
};

function command(body: Parameters<typeof invokeCommand<"support-case-command">>[1], idempotencyKey: string) {
  return invokeCommand<"support-case-command", SupportCommandResult>("support-case-command", body, { idempotencyKey });
}

async function uploadEvidence(url: string, file: EvidenceFile): Promise<void> {
  if (!file.uri) throw new Error("No pudimos leer el archivo seleccionado.");
  const response = await fetch(file.uri);
  if (!response.ok) throw new Error("No pudimos leer el archivo seleccionado.");
  const blob = await response.blob();
  const { path, token } = signedUploadParts(url);
  const { error } = await supabase.storage.from("case-attachments").uploadToSignedUrl(path, token, blob, {
    contentType: file.type,
    upsert: false,
  });
  if (error && !isAlreadyStored(error)) throw error;
}

function isAlreadyStored(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === "ResourceAlreadyExists");
}

export async function createSupportCase(input: {
  bookingId: string;
  category: CaseCategory;
  description: string;
  files: EvidenceFile[];
  attempt?: EvidenceAttempt;
}): Promise<string> {
  const attempt = input.attempt ?? createEvidenceAttempt(crypto.randomUUID());
  if (attempt.inFlight) return attempt.inFlight;
  if (attempt.stagingExpired) return Promise.reject(new Error("La evidencia temporal expiró. Selecciona los archivos nuevamente."));
  const run = (async () => {
    const stagingIds: string[] = [];
    for (const [index, file] of input.files.entries()) {
      const invalid = evidenceError(file);
      if (invalid) throw new Error(invalid);
      const key = fileKey(file);
      if (attempt.fileKeys[index] && attempt.fileKeys[index] !== key) throw new Error("El contenido de la incidencia cambió. Intenta nuevamente.");
      attempt.fileKeys[index] = key;
      if (!attempt.uploaded[index]) {
        const staged = await command({ action: "request_staging", bookingId: input.bookingId, mime: file.type, size: file.size }, `${attempt.idempotencyKey}:staging:${index}`);
        if (!staged.stagingId || !staged.signedUploadUrl) throw new Error("No pudimos preparar el archivo.");
        await uploadEvidence(staged.signedUploadUrl, file);
        markEvidenceUploaded(attempt, index, key, staged.stagingId);
      }
      const stagingId = attempt.stagingIds[index];
      if (!stagingId) throw new Error("No pudimos preparar el archivo.");
      stagingIds.push(stagingId);
    }
    try {
      const result = await command({
        action: "create",
        bookingId: input.bookingId,
        category: input.category,
        description: input.description,
        stagingIds,
      }, attempt.idempotencyKey);
      if (!result.caseId) throw new Error("No pudimos crear la incidencia.");
      return result.caseId;
    } catch (error) {
      if (error instanceof CommandError && error.code === "STAGING_EXPIRED") attempt.stagingExpired = true;
      throw error;
    }
  })();
  const tracked = run.finally(() => { if (attempt.inFlight === tracked) attempt.inFlight = undefined; });
  attempt.inFlight = tracked;
  return tracked;
}

export async function getSupportCase(caseId: string): Promise<SupportCase> {
  const result = await command({ action: "read_case", caseId }, crypto.randomUUID());
  if (!result.case) throw new Error("No pudimos cargar la incidencia.");
  return result.case;
}

export async function getSupportEvidenceUrl(caseId: string, attachmentId: string): Promise<string> {
  const result = await command({ action: "signed_evidence_url", caseId, attachmentId }, crypto.randomUUID());
  if (!result.signedUrl) throw new Error("No pudimos abrir la evidencia.");
  return result.signedUrl;
}
