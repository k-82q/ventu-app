export const SERVICE_DRAFT_VERSION = 1;

export type ServiceDraftValues = {
  categoryId?: string;
  warrantyMonths?: number;
};

export type StoredServiceDraft = ServiceDraftValues & {
  version: typeof SERVICE_DRAFT_VERSION;
  updatedAt: string;
};

export function sanitizeServiceDraft(value: unknown): ServiceDraftValues | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const draft = value as Record<string, unknown>;
  const allowed = new Set(["version", "updatedAt", "categoryId", "warrantyMonths"]);
  if (Object.keys(draft).some((key) => !allowed.has(key))) return null;
  if (draft.version !== SERVICE_DRAFT_VERSION || typeof draft.updatedAt !== "string") return null;
  if (draft.categoryId !== undefined && (typeof draft.categoryId !== "string" || !draft.categoryId)) return null;
  if (
    draft.warrantyMonths !== undefined &&
    (typeof draft.warrantyMonths !== "number" || !Number.isInteger(draft.warrantyMonths) || draft.warrantyMonths < 0)
  ) return null;
  return {
    ...(draft.categoryId === undefined ? {} : { categoryId: draft.categoryId }),
    ...(draft.warrantyMonths === undefined ? {} : { warrantyMonths: draft.warrantyMonths }),
  };
}

export function serviceDraftPayload(values: ServiceDraftValues): StoredServiceDraft {
  return {
    version: SERVICE_DRAFT_VERSION,
    ...(values.categoryId ? { categoryId: values.categoryId } : {}),
    ...(values.warrantyMonths === undefined ? {} : { warrantyMonths: values.warrantyMonths }),
    updatedAt: new Date().toISOString(),
  };
}
