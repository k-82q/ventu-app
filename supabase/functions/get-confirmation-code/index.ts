import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { decryptConfirmationCode } from "../confirmation-codes/secure-code.ts";
import { requireActiveActor } from "../_shared/moderation.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
};

function response(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );
}

async function actorId(request: Request): Promise<string | null> {
  const header = request.headers.get("Authorization") ?? "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  if (!token) return null;
  const client = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
  );
  const { data, error } = await client.auth.getUser(token);
  return error ? null : data.user?.id ?? null;
}

type LookupResult =
  | { kind: "not_found" | "forbidden" | "not_available" }
  | { kind: "available"; code: string; expiresAt: string };

async function lookupConfirmation(bookingId: string, userId: string): Promise<LookupResult> {
  const client = adminClient();
  await requireActiveActor(client, userId);
  const { data: booking, error: bookingError } = await client
    .from("bookings")
    .select("client_id")
    .eq("id", bookingId)
    .maybeSingle();
  if (bookingError) throw new Error("LOOKUP_FAILED");
  if (!booking) return { kind: "not_found" };
  if (booking.client_id !== userId) return { kind: "forbidden" };

  const { data: confirmation, error: confirmationError } = await client
    .from("service_confirmations")
    .select("code_ciphertext, expires_at")
    .eq("booking_id", bookingId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (confirmationError) throw new Error("LOOKUP_FAILED");
  if (!confirmation || Date.parse(confirmation.expires_at) <= Date.now()) {
    return { kind: "not_available" };
  }
  try {
    const key = Deno.env.get("CONFIRMATION_CODE_ENCRYPTION_KEY") ?? "";
    return {
      kind: "available",
      code: await decryptConfirmationCode(confirmation.code_ciphertext, key),
      expiresAt: confirmation.expires_at,
    };
  } catch {
    return { kind: "not_available" };
  }
}

export async function createGetConfirmationCodeHandler(
  dependencies: {
    authenticate?: (request: Request) => Promise<string | null>;
    lookup?: (bookingId: string, userId: string) => Promise<LookupResult>;
  } = {},
) {
  const authenticate = dependencies.authenticate ?? actorId;
  const lookup = dependencies.lookup ?? lookupConfirmation;
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    if (request.method !== "POST") return response({ error: "invalid_method" }, 405);

    const userId = await authenticate(request);
    if (!userId) return response({ error: "unauthenticated" }, 401);

    let bookingId: unknown;
    try {
      const body = await request.json() as Record<string, unknown>;
      bookingId = body.bookingId;
    } catch {
      return response({ error: "invalid_input" }, 400);
    }
    if (typeof bookingId !== "string" || !UUID.test(bookingId)) {
      return response({ error: "invalid_input" }, 400);
    }

    let result: LookupResult;
    try {
      result = await lookup(bookingId, userId);
    } catch (error) {
      if (error instanceof Error && error.message.includes("SUSPENDED_ACTOR")) return response({ error: "suspended_actor" }, 403);
      return response({ error: "lookup_failed" }, 500);
    }
    if (result.kind === "not_found") return response({ error: "not_found" }, 404);
    if (result.kind === "forbidden") return response({ error: "forbidden" }, 403);
    if (result.kind === "not_available") return response({ error: "not_available" }, 409);
    if (result.kind !== "available") return response({ error: "not_available" }, 409);
    return response({ code: result.code, expiresAt: result.expiresAt }, 200);
  };
}

if (import.meta.main) {
  const handler = await createGetConfirmationCodeHandler();
  Deno.serve(handler);
}
