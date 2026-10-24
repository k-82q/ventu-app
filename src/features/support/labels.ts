const CATEGORY_LABELS: Record<string, string> = {
  absence: "Inasistencia",
  quality: "Calidad",
  billing: "Cobro",
  cancellation: "Cancelación",
  security: "Seguridad",
};

const STATUS_LABELS: Record<string, string> = {
  open: "Abierto",
  awaiting_user: "Esperando información",
  awaiting_provider: "Esperando al proveedor",
  under_review: "En revisión",
  resolved: "Resuelto",
  closed: "Cerrado",
};

const EVENT_LABELS: Record<string, string> = {
  support_case_opened: "Caso abierto",
  support_case_created: "Caso abierto",
  support_case_status_changed: "Estado actualizado",
  support_case_message_added: "Mensaje agregado",
  support_case_attachment_added: "Evidencia agregada",
};

export function caseCategoryLabel(value: string): string {
  return CATEGORY_LABELS[value] ?? "Motivo no especificado";
}

export function caseStatusLabel(value: string): string {
  return STATUS_LABELS[value] ?? "Estado no disponible";
}

export function caseEventLabel(value: string): string {
  return EVENT_LABELS[value] ?? "Actualización del caso";
}
