import { deletePreference, readPreference, writePreference } from "@/lib/device-preferences";
import { createDraftWriteGuard } from "./draft-write-guard";
import {
  sanitizeServiceDraft,
  serviceDraftPayload,
  type ServiceDraftValues,
} from "./service-draft-policy";

export { SERVICE_DRAFT_VERSION, sanitizeServiceDraft, serviceDraftPayload } from "./service-draft-policy";

const draftKey = (userId: string) => `ventu:service-draft:${userId}`;
const storage = createDraftWriteGuard(writePreference, deletePreference);

export async function readServiceDraft(userId: string): Promise<ServiceDraftValues | null> {
  const raw = await readPreference(draftKey(userId));
  if (!raw) return null;
  try {
    return sanitizeServiceDraft(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function writeServiceDraft(userId: string, values: ServiceDraftValues): Promise<void> {
  await storage.write(draftKey(userId), JSON.stringify(serviceDraftPayload(values)));
}

export async function clearServiceDraft(userId: string): Promise<void> {
  await storage.clear(draftKey(userId));
}
