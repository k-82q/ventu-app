import { createClient } from "npm:@supabase/supabase-js@2.117.2";

export type SupportCaseAction = "request_staging" | "create" | "read_case" | "list_cases" | "signed_evidence_url";
export type SupportCaseCommandInput = {
  action: SupportCaseAction;
  actorId: string;
  bookingId?: string;
  caseId?: string;
  attachmentId?: string;
  category?: string;
  description?: string;
  stagingIds?: string[];
  mime?: string;
  size?: number;
  limit?: number;
  offset?: number;
  idempotencyKey: string;
};

export type SupportCaseCommandResult = {
  action: SupportCaseAction;
  caseId?: string;
  status?: string;
  payoutHold?: boolean;
  stagingId?: string;
  expiresAt?: string;
  signedUploadUrl?: string;
  signedUrl?: string;
  cases?: Array<{
    caseId: string;
    bookingId: string;
    category: string;
    status: string;
    description: string;
    createdAt: string;
  }>;
  case?: {
    caseId: string;
    bookingId: string;
    category: string;
    description: string;
    status: string;
    payoutHold: boolean;
    createdAt: string;
    messages: Array<Record<string, unknown>>;
    attachments: Array<Record<string, unknown>>;
    events: Array<Record<string, unknown>>;
  };
};

type Dependencies = {
  verifyActor?: (request: Request) => Promise<string | null>;
  command?: (input: SupportCaseCommandInput) => Promise<SupportCaseCommandResult>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CATEGORIES = new Set(["absence", "quality", "billing", "cancellation", "security"]);
const MIMES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const IDENTITY_FIELDS = ["actorId", "actor_id", "p_actor_id", "userId", "user_id", "providerId", "provider_id", "role", "roles", "payoutHold", "payout_hold", "path", "storagePath", "storage_path", "url"];
const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, idempotency-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
};

export function hasValidEvidenceMagic(bytes: Uint8Array, mime: string): boolean {
  const starts = (prefix: number[]) => prefix.every((value, index) => bytes[index] === value);
  if (mime === "image/jpeg") return starts([0xff, 0xd8, 0xff]);
  if (mime === "image/png") return starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (mime === "application/pdf") return starts([0x25, 0x50, 0x44, 0x46, 0x2d]);
  return mime === "image/webp" && starts([0x52, 0x49, 0x46, 0x46]) && bytes.slice(8, 12).every((value, index) => value === [0x57, 0x45, 0x42, 0x50][index]);
}

function response(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function errorResponse(status: number, code: string, message: string): Response {
  return response({ ok: false, error: { code, message } }, status);
}

function valueUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

function parseInput(body: unknown, idempotencyKey: string | null): Omit<SupportCaseCommandInput, "actorId"> {
  if (!body || typeof body !== "object") throw new Error("INVALID_INPUT");
  const input = body as Record<string, unknown>;
  if (IDENTITY_FIELDS.some((field) => field in input)) throw new Error("INVALID_INPUT");
  if (typeof input.action !== "string" || !["request_staging", "create", "read_case", "list_cases", "signed_evidence_url"].includes(input.action)) throw new Error("INVALID_INPUT");
  if (!idempotencyKey?.trim()) throw new Error("INVALID_IDEMPOTENCY_KEY");

  const action = input.action as SupportCaseAction;
  if (action === "request_staging") {
    if (!valueUuid(input.bookingId) || typeof input.mime !== "string" || !MIMES.has(input.mime) || !Number.isInteger(input.size) || (input.size as number) < 1 || (input.size as number) > 10 * 1024 * 1024) throw new Error("INVALID_INPUT");
    return { action, bookingId: input.bookingId, mime: input.mime, size: input.size as number, idempotencyKey };
  }
  if (action === "create") {
    if (!valueUuid(input.bookingId) || typeof input.category !== "string" || !CATEGORIES.has(input.category) || typeof input.description !== "string" || input.description.trim().length < 1 || input.description.length > 2000 || !Array.isArray(input.stagingIds) || input.stagingIds.some((id) => !valueUuid(id))) throw new Error("INVALID_INPUT");
    return { action, bookingId: input.bookingId, category: input.category, description: input.description, stagingIds: input.stagingIds as string[], idempotencyKey };
  }
  if (action === "list_cases") {
    if (input.limit !== undefined && (!Number.isInteger(input.limit) || (input.limit as number) < 1 || (input.limit as number) > 50)) throw new Error("INVALID_INPUT");
    if (input.offset !== undefined && (!Number.isInteger(input.offset) || (input.offset as number) < 0)) throw new Error("INVALID_INPUT");
    return { action, limit: input.limit === undefined ? 50 : input.limit as number, offset: input.offset === undefined ? 0 : input.offset as number, idempotencyKey };
  }
  if (!valueUuid(input.caseId)) throw new Error("INVALID_INPUT");
  if (action === "signed_evidence_url" && !valueUuid(input.attachmentId)) throw new Error("INVALID_INPUT");
  return { action, caseId: input.caseId, ...(action === "signed_evidence_url" ? { attachmentId: input.attachmentId as string } : {}), idempotencyKey };
}

async function verifyActor(request: Request): Promise<string | null> {
  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return null;
  const token = authorization.slice("Bearer ".length).trim();
  if (!token) return null;
  const client = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_ANON_KEY") ?? "");
  const { data, error } = await client.auth.getUser(token);
  return error ? null : data.user?.id ?? null;
}

function rpcMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) return String((error as { message?: unknown }).message);
  return String(error);
}

function mapRpcError(error: unknown): { status: number; code: string; message: string } {
  const message = rpcMessage(error);
  if (message.includes("CASE_FORBIDDEN")) return { status: 403, code: "FORBIDDEN", message: "No tienes permiso para este caso." };
  if (message.includes("BOOKING_FORBIDDEN")) return { status: 403, code: "FORBIDDEN", message: "No tienes permiso para esta reserva." };
  if (message.includes("CASE_NOT_FOUND")) return { status: 404, code: "NOT_FOUND", message: "Caso no encontrado." };
  if (message.includes("BOOKING_NOT_FOUND")) return { status: 404, code: "NOT_FOUND", message: "Reserva no encontrada." };
  if (message.includes("INVALID_INPUT")) return { status: 400, code: "INVALID_INPUT", message: "Payload inválido." };
  if (message.includes("CASE_IDEMPOTENCY_MISMATCH")) return { status: 409, code: "IDEMPOTENCY_MISMATCH", message: "La clave ya fue usada con otra solicitud." };
  if (message.includes("STAGING_EXPIRED")) return { status: 409, code: "STAGING_EXPIRED", message: "La evidencia temporal expiró." };
  if (message.includes("STAGING_INVALID")) return { status: 409, code: "STAGING_INVALID", message: "La evidencia temporal no es válida." };
  return { status: 500, code: "CASE_COMMAND_FAILED", message: "No se pudo completar la operación." };
}

function adminClient() {
  return createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
}

type RpcClient = {
  rpc: (name: string, params: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
  download: (path: string) => Promise<{ data: Blob | null; error: unknown }>;
  createSignedUploadUrl: (path: string, options: { upsert: boolean }) => Promise<{ data: { signedUrl: string } | null; error: unknown }>;
  createSignedUrl: (path: string, expiresIn: number) => Promise<{ data: { signedUrl: string } | null; error: unknown }>;
};

function defaultRpcClient(): RpcClient {
  const client = adminClient();
  const storage = client.storage.from("case-attachments");
  return {
    rpc: async (name, params) => await client.rpc(name, params),
    download: async (path) => await storage.download(path),
    createSignedUploadUrl: async (path, options) => await storage.createSignedUploadUrl(path, options),
    createSignedUrl: async (path, expiresIn) => await storage.createSignedUrl(path, expiresIn),
  };
}

function rawRow(data: unknown): Record<string, unknown> {
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== "object") throw new Error("CASE_COMMAND_FAILED");
  return row as Record<string, unknown>;
}

function rawRows(data: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(data)) return [];
  return data.filter((row): row is Record<string, unknown> => !!row && typeof row === "object");
}

function mapNestedRows(value: unknown, keys: Record<string, string>): Array<Record<string, unknown>> {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    if (!item || typeof item !== "object") return {};
    const source = item as Record<string, unknown>;
    return Object.fromEntries(Object.entries(source).map(([key, entry]) => [keys[key] ?? key, entry]));
  });
}

export function mapRpcResult(action: SupportCaseAction, data: unknown): SupportCaseCommandResult {
  if (action === "list_cases") {
    return {
      action,
      cases: rawRows(data).map((item) => ({
        caseId: String(item.case_id),
        bookingId: String(item.booking_id),
        category: String(item.category),
        status: String(item.status),
        description: String(item.description),
        createdAt: String(item.created_at),
      })),
    };
  }
  const row = rawRow(data);
  if (action === "request_staging") {
    return {
      action,
      stagingId: String(row.staging_id),
      expiresAt: String(row.expires_at),
      signedUploadUrl: String(row.signed_upload_url ?? ""),
    };
  }
  if (action === "create") {
    return {
      action,
      caseId: String(row.case_id),
      status: String(row.status),
      payoutHold: Boolean(row.payout_hold),
    };
  }
  if (action === "signed_evidence_url") return { action, signedUrl: String(row.signed_url ?? "") };
  return {
    action,
    caseId: String(row.case_id),
    case: {
      caseId: String(row.case_id),
      bookingId: String(row.booking_id),
      category: String(row.category),
      description: String(row.description),
      status: String(row.status),
      payoutHold: Boolean(row.payout_hold),
      createdAt: String(row.created_at),
      messages: mapNestedRows(row.messages, { message_id: "messageId", author_id: "authorId", created_at: "createdAt" }),
      attachments: mapNestedRows(row.attachments, { attachment_id: "attachmentId", message_id: "messageId", created_at: "createdAt" }),
      events: mapNestedRows(row.events, { event_id: "eventId", actor_id: "actorId", created_at: "createdAt" }),
    },
  };
}

export async function runSupportCaseCommand(input: SupportCaseCommandInput, client = defaultRpcClient()): Promise<SupportCaseCommandResult> {
  if (input.action === "create") {
    const { data: staged, error: stagingError } = await client.rpc("get_case_evidence_staging", {
      p_booking_id: input.bookingId,
      p_actor_id: input.actorId,
      p_staging_ids: input.stagingIds,
    });
    if (!stagingError) {
      for (const evidence of (staged as Array<{ path: string; mime: string }> | null) ?? []) {
        const { data: file, error: downloadError } = await client.download(evidence.path);
        if (downloadError || !file || !hasValidEvidenceMagic(new Uint8Array(await file.arrayBuffer()), evidence.mime)) throw new Error("STAGING_INVALID");
      }
    } else if (!rpcMessage(stagingError).includes("STAGING_INVALID")) {
      throw stagingError;
    }
  }
  const rpc = input.action === "request_staging" ? "request_case_evidence_staging" : input.action === "create" ? "create_support_case" : input.action === "read_case" ? "read_support_case" : input.action === "list_cases" ? "list_support_cases" : "create_support_case_signed_url";
  const params = input.action === "request_staging"
      ? { p_booking_id: input.bookingId, p_actor_id: input.actorId, p_mime: input.mime, p_size: input.size, p_idempotency_key: input.idempotencyKey }
    : input.action === "create"
      ? { p_booking_id: input.bookingId, p_actor_id: input.actorId, p_category: input.category, p_description: input.description, p_staging_ids: input.stagingIds, p_idempotency_key: input.idempotencyKey }
      : input.action === "read_case"
        ? { p_case_id: input.caseId, p_actor_id: input.actorId }
        : input.action === "list_cases"
          ? { p_actor_id: input.actorId, p_limit: input.limit, p_offset: input.offset }
        : { p_case_id: input.caseId, p_attachment_id: input.attachmentId, p_actor_id: input.actorId };
  const { data, error } = await client.rpc(rpc, params);
  if (error) throw error;
  if (input.action === "request_staging") {
    const row = rawRow(data);
    const { data: upload, error: uploadError } = await client.createSignedUploadUrl(String(row.path), { upsert: false });
    if (uploadError || !upload) throw uploadError ?? new Error("CASE_COMMAND_FAILED");
    return mapRpcResult(input.action, { ...row, signed_upload_url: upload.signedUrl });
  }
  if (input.action === "signed_evidence_url") {
    const row = rawRow(data);
    const { data: signed, error: signedError } = await client.createSignedUrl(String(row.path), 300);
    if (signedError || !signed) throw signedError ?? new Error("CASE_COMMAND_FAILED");
    return mapRpcResult(input.action, { signed_url: signed.signedUrl });
  }
  return mapRpcResult(input.action, data);
}

async function command(input: SupportCaseCommandInput): Promise<SupportCaseCommandResult> {
  return runSupportCaseCommand(input);
}

export function createSupportCaseHandler(dependencies: Dependencies = {}) {
  const authenticate = dependencies.verifyActor ?? verifyActor;
  const execute = dependencies.command ?? command;
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    if (request.method !== "POST") return errorResponse(400, "INVALID_METHOD", "Método no permitido.");
    let parsed: Omit<SupportCaseCommandInput, "actorId">;
    try {
      parsed = parseInput(await request.json(), request.headers.get("Idempotency-Key"));
    } catch (error) {
      const code = rpcMessage(error);
      return errorResponse(400, code === "INVALID_IDEMPOTENCY_KEY" ? code : "INVALID_INPUT", "Payload inválido.");
    }
    const actorId = await authenticate(request);
    if (!actorId) return errorResponse(401, "UNAUTHENTICATED", "Debes iniciar sesión.");
    try {
      return response({ ok: true, data: await execute({ ...parsed, actorId }), }, 200);
    } catch (error) {
      const mapped = mapRpcError(error);
      return errorResponse(mapped.status, mapped.code, mapped.message);
    }
  };
}

if (import.meta.main) Deno.serve(createSupportCaseHandler());
