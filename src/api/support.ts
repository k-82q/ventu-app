import { invokeCommand } from "@/lib/commands";
import { supabase } from "@/lib/supabase";
import {
  createEvidenceAttempt,
  runEvidenceAttempt,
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

export type SupportCaseSummary = Pick<SupportCase, "caseId" | "bookingId" | "category" | "description" | "status" | "createdAt">;


type SupportCommandResult = {
  action: string;
  stagingId?: string;
  signedUploadUrl?: string;
  caseId?: string;
  payoutHold?: boolean;
  case?: SupportCase;
  cases?: SupportCaseSummary[];
  signedUrl?: string;
};

export type SupportCaseCreation = { caseId: string; payoutHold: boolean };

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
}): Promise<SupportCaseCreation> {
  const attempt = input.attempt ?? createEvidenceAttempt(crypto.randomUUID());
  const result = await runEvidenceAttempt({ bookingId: input.bookingId, category: input.category, description: input.description, files: input.files, attempt }, {
    command: async (body, idempotencyKey) => command(body as Parameters<typeof command>[0], idempotencyKey),
    upload: uploadEvidence,
  });
  return { caseId: result.caseId!, payoutHold: result.payoutHold === true };
}

export async function getSupportCase(caseId: string): Promise<SupportCase> {
  const result = await command({ action: "read_case", caseId }, crypto.randomUUID());
  if (!result.case) throw new Error("No pudimos cargar la incidencia.");
  return result.case;
}

export async function listSupportCases(input: { limit?: number; offset?: number } = {}): Promise<SupportCaseSummary[]> {
  const result = await command({ action: "list_cases", limit: input.limit, offset: input.offset }, crypto.randomUUID());
  return result.cases ?? [];
}

export async function getSupportEvidenceUrl(caseId: string, attachmentId: string): Promise<string> {
  const result = await command({ action: "signed_evidence_url", caseId, attachmentId }, crypto.randomUUID());
  if (!result.signedUrl) throw new Error("No pudimos abrir la evidencia.");
  return result.signedUrl;
}
