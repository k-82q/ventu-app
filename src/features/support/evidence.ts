export const SUPPORT_EVIDENCE_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const MAX_SUPPORT_EVIDENCE_SIZE = 10 * 1024 * 1024;

export type EvidenceFile = {
  name: string;
  type: string;
  size: number;
  lastModified?: number;
  uri?: string;
};

export type EvidenceAttempt = {
  idempotencyKey: string;
  fileKeys: (string | undefined)[];
  stagingIds: (string | undefined)[];
  uploaded: boolean[];
  inFlight?: Promise<EvidenceCommandResult>;
  stagingExpired?: boolean;
};

export type EvidenceCommandResult = {
  stagingId?: string;
  signedUploadUrl?: string;
  caseId?: string;
  payoutHold?: boolean;
};

export type EvidenceAttemptInput = {
  bookingId: string;
  category: string;
  description: string;
  files: EvidenceFile[];
  attempt: EvidenceAttempt;
};

export type EvidenceAttemptDependencies = {
  command: (body: Record<string, unknown>, idempotencyKey: string) => Promise<EvidenceCommandResult>;
  upload: (signedUploadUrl: string, file: EvidenceFile) => Promise<void>;
};

export function evidenceError(file: EvidenceFile): string | undefined {
  if (!SUPPORT_EVIDENCE_MIMES.includes(file.type as (typeof SUPPORT_EVIDENCE_MIMES)[number]) || file.size < 1 || file.size > MAX_SUPPORT_EVIDENCE_SIZE) {
    return "El archivo debe ser JPG, PNG, WebP o PDF y pesar hasta 10 MiB.";
  }
  return undefined;
}

export function fileKey(file: EvidenceFile): string {
  return `${file.name}:${file.type}:${file.size}:${file.lastModified ?? 0}`;
}

export function createEvidenceAttempt(idempotencyKey: string): EvidenceAttempt {
  return { idempotencyKey, fileKeys: [], stagingIds: [], uploaded: [], stagingExpired: false };
}

export function markEvidenceUploaded(attempt: EvidenceAttempt, index: number, key: string, stagingId: string): void {
  if (attempt.fileKeys[index] && attempt.fileKeys[index] !== key) {
    throw new Error("El contenido de la incidencia cambió. Intenta nuevamente.");
  }
  if (attempt.uploaded[index] && attempt.stagingIds[index] !== stagingId) {
    throw new Error("La evidencia temporal no coincide con el intento.");
  }
  attempt.fileKeys[index] = key;
  attempt.stagingIds[index] = stagingId;
  attempt.uploaded[index] = true;
}

export function runEvidenceAttempt(input: EvidenceAttemptInput, dependencies: EvidenceAttemptDependencies): Promise<EvidenceCommandResult> {
  if (input.attempt.inFlight) return input.attempt.inFlight;
  if (input.attempt.stagingExpired) return Promise.reject(new Error("La evidencia temporal expiró. Selecciona los archivos nuevamente."));
  const run = (async () => {
    const stagingIds: string[] = [];
    for (const [index, file] of input.files.entries()) {
      const invalid = evidenceError(file);
      if (invalid) throw new Error(invalid);
      const key = fileKey(file);
      if (input.attempt.fileKeys[index] && input.attempt.fileKeys[index] !== key) throw new Error("El contenido de la incidencia cambió. Intenta nuevamente.");
      input.attempt.fileKeys[index] = key;
      if (!input.attempt.uploaded[index]) {
        const staged = await dependencies.command({ action: "request_staging", bookingId: input.bookingId, mime: file.type, size: file.size }, `${input.attempt.idempotencyKey}:staging:${index}`);
        if (!staged.stagingId || !staged.signedUploadUrl) throw new Error("No pudimos preparar el archivo.");
        await dependencies.upload(staged.signedUploadUrl, file);
        markEvidenceUploaded(input.attempt, index, key, staged.stagingId);
      }
      const stagingId = input.attempt.stagingIds[index];
      if (!stagingId) throw new Error("No pudimos preparar el archivo.");
      stagingIds.push(stagingId);
    }
    try {
      const result = await dependencies.command({ action: "create", bookingId: input.bookingId, category: input.category, description: input.description, stagingIds }, input.attempt.idempotencyKey);
      if (!result.caseId) throw new Error("No pudimos crear la incidencia.");
      return result;
    } catch (error) {
      if (isStagingExpired(error)) input.attempt.stagingExpired = true;
      throw error;
    }
  })();
  const tracked = run.finally(() => { if (input.attempt.inFlight === tracked) input.attempt.inFlight = undefined; });
  input.attempt.inFlight = tracked;
  return tracked;
}

function isStagingExpired(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === "STAGING_EXPIRED");
}

export function signedUploadParts(value: string): { path: string; token: string } {
  try {
    const url = new URL(value);
    const marker = "/object/upload/sign/";
    const start = url.pathname.indexOf(marker);
    const parts = start < 0 ? [] : url.pathname.slice(start + marker.length).split("/");
    const bucket = decodeURIComponent(parts.shift() ?? "");
    const path = decodeURIComponent(parts.join("/"));
    const token = url.searchParams.get("token")?.trim() ?? "";
    if ((url.protocol !== "https:" && url.protocol !== "http:") || bucket !== "case-attachments" || !path || !token || parts.some((part) => !part)) throw new Error("invalid");
    return { path, token };
  } catch {
    throw new Error("No pudimos preparar el archivo.");
  }
}
