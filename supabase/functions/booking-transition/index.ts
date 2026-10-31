import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { requireActiveActor } from "../_shared/moderation.ts";

export type BookingStatus =
  | "requested"
  | "accepted"
  | "in_progress"
  | "completion_requested"
  | "completed"
  | "rejected"
  | "cancelled";

export type TransitionInput = {
  bookingId: string;
  expectedStatus: BookingStatus;
  to: BookingStatus;
  actorId: string;
  idempotencyKey: string;
};

type TransitionResult = {
  id: string;
  status: BookingStatus;
  payment_status: string;
  confirmation_status: string;
  amount_clp: number;
  scheduled_at: string;
};

type Dependencies = {
  verifyActor?: (request: Request) => Promise<string | null>;
  transition?: (input: TransitionInput) => Promise<TransitionResult>;
};

const STATUSES = new Set<BookingStatus>([
  "requested",
  "accepted",
  "in_progress",
  "completion_requested",
  "completed",
  "rejected",
  "cancelled",
]);
const IDENTITY_FIELDS = [
  "actorId", "actor_id", "p_actor_id", "userId", "user_id",
  "providerId", "provider_id", "roles", "role",
];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, idempotency-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
};

function response(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function errorResponse(status: number, code: string, message: string): Response {
  return response({ ok: false, error: { code, message } }, status);
}

function validStatus(value: unknown): value is BookingStatus {
  return typeof value === "string" && STATUSES.has(value as BookingStatus);
}

function parseInput(body: unknown, idempotencyKey: string | null): Omit<TransitionInput, "actorId"> {
  if (!body || typeof body !== "object") throw new Error("INVALID_INPUT");
  const input = body as Record<string, unknown>;
  if (IDENTITY_FIELDS.some((field) => field in input)) throw new Error("INVALID_INPUT");
  if (typeof input.bookingId !== "string" || !UUID.test(input.bookingId)) throw new Error("INVALID_INPUT");
  if (!validStatus(input.expectedStatus) || !validStatus(input.to)) throw new Error("INVALID_INPUT");
  if (!idempotencyKey?.trim()) throw new Error("INVALID_IDEMPOTENCY_KEY");
  return {
    bookingId: input.bookingId,
    expectedStatus: input.expectedStatus,
    to: input.to,
    idempotencyKey,
  };
}

async function verifyActor(request: Request): Promise<string | null> {
  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return null;
  const token = authorization.slice("Bearer ".length).trim();
  if (!token) return null;
  const client = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
  );
  const { data, error } = await client.auth.getUser(token);
  return error ? null : data.user?.id ?? null;
}

function rpcMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return String(error);
}

function mapRpcError(error: unknown): { status: number; code: string; message: string } {
  const message = rpcMessage(error);
  if (message.includes("SUSPENDED_ACTOR")) return { status: 403, code: "SUSPENDED_ACTOR", message: "Tu cuenta está suspendida." };
  if (message.includes("BOOKING_NOT_FOUND")) return { status: 404, code: "BOOKING_NOT_FOUND", message: "Reserva no encontrada." };
  if (message.includes("BOOKING_FORBIDDEN")) return { status: 403, code: "FORBIDDEN", message: "No tienes permiso para esta reserva." };
  if (message.includes("BOOKING_STATE_CONFLICT")) return { status: 409, code: "BOOKING_STATE_CONFLICT", message: "La reserva cambió antes de completar la operación." };
  if (message.includes("INVALID_TRANSITION")) return { status: 409, code: "INVALID_TRANSITION", message: "La transición solicitada no está permitida." };
  if (message.includes("IDEMPOTENCY_MISMATCH")) return { status: 409, code: "IDEMPOTENCY_MISMATCH", message: "La clave ya fue usada con otra solicitud." };
  return { status: 500, code: "TRANSITION_FAILED", message: "No se pudo actualizar la reserva." };
}

function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
}

async function transition(input: TransitionInput): Promise<TransitionResult> {
  await requireActiveActor(adminClient(), input.actorId);
  const { data, error } = await adminClient().rpc("transition_booking", {
    p_booking_id: input.bookingId,
    p_actor_id: input.actorId,
    p_expected_status: input.expectedStatus,
    p_to: input.to,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("TRANSITION_FAILED");
  return row as TransitionResult;
}

export function createBookingTransitionHandler(dependencies: Dependencies = {}) {
  const authenticate = dependencies.verifyActor ?? verifyActor;
  const execute = dependencies.transition ?? transition;
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    if (request.method !== "POST") return errorResponse(400, "INVALID_METHOD", "Método no permitido.");

    let input: Omit<TransitionInput, "actorId">;
    try {
      input = parseInput(await request.json(), request.headers.get("Idempotency-Key"));
    } catch (error) {
      const code = rpcMessage(error);
      return errorResponse(400, code === "INVALID_IDEMPOTENCY_KEY" ? code : "INVALID_INPUT", "Payload inválido.");
    }

    const actorId = await authenticate(request);
    if (!actorId) return errorResponse(401, "UNAUTHENTICATED", "Debes iniciar sesión.");
    if (input.expectedStatus === "in_progress" && input.to === "completion_requested") {
      return errorResponse(409, "OTP_REQUIRED", "La reserva requiere confirmación OTP del proveedor.");
    }

    try {
      return response({ ok: true, data: await execute({ ...input, actorId }) }, 200);
    } catch (error) {
      const mapped = mapRpcError(error);
      return errorResponse(mapped.status, mapped.code, mapped.message);
    }
  };
}

if (import.meta.main) Deno.serve(createBookingTransitionHandler());
