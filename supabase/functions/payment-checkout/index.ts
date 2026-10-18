// OBS-55: inicia el checkout de una reserva (ADR-002, comercio único).
// El monto nunca se acepta del cliente: `create_payment_checkout` lo
// calcula server-side desde `services.price_clp` y es la única autoridad
// sobre idempotencia y elegibilidad (ver la migración OBS-55). Esta capa
// solo valida forma, resuelve el actor desde el JWT y, una vez que la RPC
// confirma el pago, llama al PSP (stub, ver psp-client.ts).

import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { stubPspClient, type PspClient, type PspOrder } from "./psp-client.ts";

export type CheckoutInput = {
  bookingId: string;
  actorId: string;
  idempotencyKey: string;
};

export type CheckoutResult = {
  paymentId: string;
  bookingId: string;
  status: string;
  grossAmount: number;
};

type Dependencies = {
  verifyActor?: (request: Request) => Promise<string | null>;
  checkout?: (input: CheckoutInput) => Promise<CheckoutResult>;
  pspClient?: PspClient;
  findExistingPspOrder?: (paymentId: string) => Promise<PspOrder | null>;
  attachPspReference?: (paymentId: string, order: PspOrder) => Promise<void>;
};

const FORBIDDEN_FIELDS = [
  "actorId", "actor_id", "p_actor_id", "userId", "user_id",
  "amountClp", "amount_clp", "grossAmount", "gross_amount", "amount",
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

function parseInput(body: unknown, idempotencyKey: string | null): Omit<CheckoutInput, "actorId"> {
  if (!body || typeof body !== "object") throw new Error("INVALID_INPUT");
  const input = body as Record<string, unknown>;
  if (FORBIDDEN_FIELDS.some((field) => field in input)) throw new Error("INVALID_INPUT");
  if (typeof input.bookingId !== "string" || !UUID.test(input.bookingId)) throw new Error("INVALID_INPUT");
  if (!idempotencyKey?.trim()) throw new Error("INVALID_IDEMPOTENCY_KEY");
  return { bookingId: input.bookingId, idempotencyKey };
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

function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
}

async function checkout(input: CheckoutInput): Promise<CheckoutResult> {
  const { data, error } = await adminClient().rpc("create_payment_checkout", {
    p_booking_id: input.bookingId,
    p_actor_id: input.actorId,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("CHECKOUT_FAILED");
  return {
    paymentId: row.payment_id,
    bookingId: row.booking_id,
    status: row.status,
    grossAmount: Number(row.gross_amount),
  };
}

// Resuelve la RPC a nivel de fila (idempotencia por booking+key), pero no
// evita que el mismo payment_id llegue dos veces hasta aquí (p. ej. un
// reintento de red después de que la primera respuesta se perdió). Antes de
// llamar al PSP, se comprueba si esa orden ya existe para no crear una
// segunda orden de cobro con el PSP real.
async function findExistingPspOrder(paymentId: string): Promise<PspOrder | null> {
  const { data, error } = await adminClient()
    .from("payments")
    .select("psp_reference, raw")
    .eq("id", paymentId)
    .maybeSingle();
  if (error) throw error;
  if (!data?.psp_reference) return null;
  const raw = (data.raw ?? {}) as Partial<PspOrder>;
  return { orderId: data.psp_reference, checkoutUrl: raw.checkoutUrl ?? "" };
}

async function attachPspReference(paymentId: string, order: PspOrder): Promise<void> {
  const { error } = await adminClient()
    .from("payments")
    .update({ psp_reference: order.orderId, raw: order })
    .eq("id", paymentId)
    .is("psp_reference", null);
  if (error) throw error;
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
  if (message.includes("BOOKING_NOT_FOUND")) return { status: 404, code: "BOOKING_NOT_FOUND", message: "Reserva no encontrada." };
  if (message.includes("BOOKING_FORBIDDEN")) return { status: 403, code: "FORBIDDEN", message: "No tienes permiso para esta reserva." };
  if (message.includes("BOOKING_NOT_PAYABLE")) return { status: 409, code: "BOOKING_NOT_PAYABLE", message: "La reserva no está en un estado que admita pago." };
  if (message.includes("PAYMENT_ALREADY_STARTED")) return { status: 409, code: "PAYMENT_ALREADY_STARTED", message: "Esta reserva ya tiene un pago en curso." };
  if (message.includes("BOOKING_STATE_CONFLICT")) return { status: 409, code: "BOOKING_STATE_CONFLICT", message: "La reserva cambió antes de completar el pago." };
  if (message.includes("PAYMENT_IDEMPOTENCY_MISMATCH")) return { status: 409, code: "PAYMENT_IDEMPOTENCY_MISMATCH", message: "La clave ya fue usada con otra solicitud." };
  return { status: 500, code: "CHECKOUT_FAILED", message: "No se pudo iniciar el pago." };
}

export function createPaymentCheckoutHandler(dependencies: Dependencies = {}) {
  const authenticate = dependencies.verifyActor ?? verifyActor;
  const execute = dependencies.checkout ?? checkout;
  const psp = dependencies.pspClient ?? stubPspClient;
  const findExisting = dependencies.findExistingPspOrder ?? findExistingPspOrder;
  const attachReference = dependencies.attachPspReference ?? attachPspReference;

  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    if (request.method !== "POST") return errorResponse(400, "INVALID_METHOD", "Método no permitido.");

    let input: Omit<CheckoutInput, "actorId">;
    try {
      input = parseInput(await request.json(), request.headers.get("Idempotency-Key"));
    } catch (error) {
      const code = rpcMessage(error);
      return errorResponse(400, code === "INVALID_IDEMPOTENCY_KEY" ? code : "INVALID_INPUT", "Payload inválido.");
    }

    const actorId = await authenticate(request);
    if (!actorId) return errorResponse(401, "UNAUTHENTICATED", "Debes iniciar sesión.");

    let result: CheckoutResult;
    try {
      result = await execute({ ...input, actorId });
    } catch (error) {
      const mapped = mapRpcError(error);
      return errorResponse(mapped.status, mapped.code, mapped.message);
    }

    const existing = await findExisting(result.paymentId);
    const order = existing ?? await psp.createOrder({ paymentId: result.paymentId, amountClp: result.grossAmount });
    if (!existing) await attachReference(result.paymentId, order);

    return response({
      ok: true,
      data: {
        paymentId: result.paymentId,
        bookingId: result.bookingId,
        status: result.status,
        amountClp: result.grossAmount,
        pspOrder: order,
      },
    }, 200);
  };
}

if (import.meta.main) Deno.serve(createPaymentCheckoutHandler());
