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
  inFlight?: Promise<string>;
  stagingExpired?: boolean;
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
