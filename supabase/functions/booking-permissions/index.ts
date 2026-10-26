import { createClient } from "npm:@supabase/supabase-js@2.117.2";

export type BookingStatus =
  | "requested"
  | "accepted"
  | "in_progress"
  | "completion_requested"
  | "completed"
  | "rejected"
  | "cancelled";

export type BookingPermission = {
  bookingId: string;
  status: BookingStatus;
  allowedTransitions: BookingStatus[];
};

export type PermissionsInput = { actorId: string; bookingIds: string[] };

type Dependencies = {
  verifyActor?: (request: Request) => Promise<string | null>;
  permissions?: (input: PermissionsInput) => Promise<BookingPermission[]>;
};

const STATUSES = new Set<BookingStatus>([
  "requested", "accepted", "in_progress", "completion_requested", "completed", "rejected", "cancelled",
]);
const IDENTITY_FIELDS = [
  "actorId", "actor_id", "p_actor_id", "userId", "user_id", "providerId", "provider_id", "roles", "role",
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

function parseInput(body: unknown): Omit<PermissionsInput, "actorId"> {
  if (!body || typeof body !== "object") throw new Error("INVALID_INPUT");
  const input = body as Record<string, unknown>;
  if (IDENTITY_FIELDS.some((field) => field in input)) throw new Error("INVALID_INPUT");
  if (!Array.isArray(input.bookingIds) || input.bookingIds.some((id) => typeof id !== "string" || !UUID.test(id))) {
    throw new Error("INVALID_INPUT");
  }
  const bookingIds = [...new Set(input.bookingIds.map((id) => id.toLowerCase()))];
  if (bookingIds.length > 100) throw new Error("TOO_MANY_BOOKINGS");
  return { bookingIds };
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

async function permissions(input: PermissionsInput): Promise<BookingPermission[]> {
  const { data, error } = await createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  ).rpc("get_booking_permissions", {
    p_booking_ids: input.bookingIds,
    p_actor_id: input.actorId,
  });
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error("PERMISSIONS_FAILED");
  return data.map((row) => ({
    bookingId: row.booking_id,
    status: row.status,
    allowedTransitions: row.allowed_transitions,
  }));
}

export function createBookingPermissionsHandler(dependencies: Dependencies = {}) {
  const authenticate = dependencies.verifyActor ?? verifyActor;
  const execute = dependencies.permissions ?? permissions;
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    if (request.method !== "POST") return errorResponse(400, "INVALID_METHOD", "Método no permitido.");

    let input: Omit<PermissionsInput, "actorId">;
    try {
      input = parseInput(await request.json());
    } catch (error) {
      return errorResponse(400, error instanceof Error && error.message === "TOO_MANY_BOOKINGS" ? "TOO_MANY_BOOKINGS" : "INVALID_INPUT", "Payload inválido.");
    }

    const actorId = await authenticate(request);
    if (!actorId) return errorResponse(401, "UNAUTHENTICATED", "Debes iniciar sesión.");

    try {
      const items = await execute({ ...input, actorId });
      return response({ ok: true, data: { items: items.map(({ bookingId, status, allowedTransitions }) => ({ bookingId, status, allowedTransitions })) } }, 200);
    } catch {
      return errorResponse(500, "PERMISSIONS_FAILED", "No se pudieron cargar los permisos.");
    }
  };
}

if (import.meta.main) Deno.serve(createBookingPermissionsHandler());
