import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import { requireIdempotencyKey } from "../_shared/idempotency.ts";

export type ReleasePreparation = {
  intentId: string | null;
  status: string;
  amountClp: number | null;
  decision: "prepared" | "denied";
  denialCode: string | null;
};

type ReleaseInput = {
  bookingId: string;
  paymentId: string;
  providerId: string;
  amountClp: number;
};

type Dependencies = {
  verifyActor?: (request: Request) => Promise<string | null>;
  prepare?: (input: ReleaseInput & { actorId: string; idempotencyKey: string }) => Promise<ReleasePreparation>;
};

type RpcClient = Pick<SupabaseClient, "rpc">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CORS = {
  "Access-Control-Allow-Headers": "authorization, content-type, idempotency-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
};

function reply(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: CORS });
}

function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
}

function parseBody(body: unknown): ReleaseInput {
  if (!body || typeof body !== "object") throw new Error("INVALID_INPUT");
  const input = body as Record<string, unknown>;
  if (Object.keys(input).some((key) => ["actorId", "actor_id", "userId", "provider"].includes(key))) {
    throw new Error("INVALID_INPUT");
  }
  if (
    typeof input.bookingId !== "string" || !UUID.test(input.bookingId) ||
    typeof input.paymentId !== "string" || !UUID.test(input.paymentId) ||
    typeof input.providerId !== "string" || !UUID.test(input.providerId) ||
    typeof input.amountClp !== "number" || !Number.isSafeInteger(input.amountClp) || input.amountClp <= 0
  ) throw new Error("INVALID_INPUT");
  return {
    bookingId: input.bookingId,
    paymentId: input.paymentId,
    providerId: input.providerId,
    amountClp: input.amountClp,
  };
}

async function verifyActor(request: Request): Promise<string | null> {
  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return null;
  const token = authorization.slice("Bearer ".length).trim();
  if (!token) return null;
  const { data, error } = await createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
  ).auth.getUser(token);
  return error ? null : data.user?.id ?? null;
}

async function prepare(
  input: ReleaseInput & { actorId: string; idempotencyKey: string },
  client: RpcClient = adminClient(),
): Promise<ReleasePreparation> {
  const { data, error } = await client.rpc("prepare_payment_release", {
    p_booking_id: input.bookingId,
    p_payment_id: input.paymentId,
    p_provider_id: input.providerId,
    p_amount_clp: input.amountClp,
    p_actor_id: input.actorId,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("RELEASE_PREPARATION_FAILED");
  return {
    intentId: row.intent_id ?? null,
    status: row.status,
    amountClp: row.amount_clp == null ? null : Number(row.amount_clp),
    decision: row.decision,
    denialCode: row.denial_code ?? null,
  };
}

function errorCode(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("ADMIN_REQUIRED") ? "PAYOUT_ADMIN_REQUIRED" :
    message.includes("IDEMPOTENCY") ? message :
    message.includes("NOT_FOUND") ? message :
    message.includes("INVALID") ? message : "RELEASE_PREPARATION_FAILED";
}

export function createPaymentReleaseHandler(dependencies: Dependencies = {}) {
  const authenticate = dependencies.verifyActor ?? verifyActor;
  const execute = dependencies.prepare ?? prepare;
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.method !== "POST") return reply({ ok: false, error: { code: "INVALID_METHOD" } }, 405);

    let input: ReleaseInput;
    let idempotencyKey: string;
    try {
      input = parseBody(await request.json());
      idempotencyKey = requireIdempotencyKey(request);
    } catch {
      return reply({ ok: false, error: { code: "INVALID_INPUT" } }, 400);
    }

    const actorId = await authenticate(request);
    if (!actorId) return reply({ ok: false, error: { code: "UNAUTHENTICATED" } }, 401);

    let result: ReleasePreparation;
    try {
      result = await execute({ ...input, actorId, idempotencyKey });
    } catch (error) {
      const code = errorCode(error);
      return reply({ ok: false, error: { code, message: "No se pudo preparar la liberación." } }, code.includes("ADMIN") ? 403 : code.includes("INVALID") ? 400 : 409);
    }

    if (result.decision === "denied") {
      return reply({ ok: false, data: result, error: { code: result.denialCode ?? "RELEASE_NOT_ELIGIBLE" } }, 409);
    }

    // No provider adapter exists in this OBS. Preparation is durable; money movement is not attempted.
    return reply({ ok: false, data: result, error: { code: "PAYOUT_PROVIDER_UNAVAILABLE" } }, 503);
  };
}

if (import.meta.main) Deno.serve(createPaymentReleaseHandler());
