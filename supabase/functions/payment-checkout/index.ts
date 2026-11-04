// OBS-55: Webpay Plus checkout. PostgreSQL is the authority for amount,
// eligibility, ownership and the single PSP claim; this function never trusts
// client-supplied money or identity fields.

import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { webpayClient, type PspClient, type PspOrder, type PspResult } from "../_shared/webpay-client.ts";
import { requireActiveActor } from "../_shared/moderation.ts";

export type CheckoutInput = { bookingId: string; actorId: string; idempotencyKey: string };
export type CheckoutResult = {
  paymentId: string;
  bookingId: string;
  status: string;
  grossAmount: number;
  pspReference: string;
  pspClaimed: boolean;
};
type CommitInput = { action: "commit" | "status" | "abort"; paymentId: string; token: string; actorId: string };
type CommitContext = { paymentId: string; bookingId: string; status: string; grossAmount: number };

type Dependencies = {
  verifyActor?: (request: Request) => Promise<string | null>;
  checkout?: (input: CheckoutInput) => Promise<CheckoutResult>;
  pspClient?: PspClient;
  findExistingPspOrder?: (paymentId: string) => Promise<PspOrder | "claimed" | null>;
  attachPspReference?: (paymentId: string, order: PspOrder) => Promise<void>;
  loadCommitContext?: (input: CommitInput) => Promise<CommitContext>;
  recordCommitResult?: (input: CommitInput, result: PspResult) => Promise<string>;
};

const FORBIDDEN_FIELDS = ["actorId", "actor_id", "p_actor_id", "userId", "user_id", "amountClp", "amount_clp", "grossAmount", "gross_amount", "amount"];
// Transbank answers 422 with this message when the buyer abandoned the form;
// it is the only evidence `record_payment_checkout_result` accepts for 'abort'.
const ABORTED_EVIDENCE = { error_message: "Transaction has an invalid finished state: aborted" };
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
function rpcMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
  return String(error);
}

function parseInput(body: unknown, idempotencyKey: string | null): Omit<CheckoutInput, "actorId"> | Omit<CommitInput, "actorId"> {
  if (!body || typeof body !== "object") throw new Error("INVALID_INPUT");
  const input = body as Record<string, unknown>;
  if (FORBIDDEN_FIELDS.some((field) => field in input)) throw new Error("INVALID_INPUT");
  if (input.action === "commit" || input.action === "status") {
    if (typeof input.paymentId !== "string" || !UUID.test(input.paymentId) || typeof input.token !== "string" || !input.token.trim()) {
      throw new Error("INVALID_INPUT");
    }
    return { action: input.action, paymentId: input.paymentId, token: input.token } as Omit<CommitInput, "actorId">;
  }
  if (typeof input.bookingId !== "string" || !UUID.test(input.bookingId)) throw new Error("INVALID_INPUT");
  if (!idempotencyKey?.trim()) throw new Error("INVALID_IDEMPOTENCY_KEY");
  return { bookingId: input.bookingId, idempotencyKey };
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
function adminClient() {
  return createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
}

async function checkout(input: CheckoutInput): Promise<CheckoutResult> {
  await requireActiveActor(adminClient(), input.actorId);
  const { data, error } = await adminClient().rpc("create_payment_checkout", {
    p_booking_id: input.bookingId, p_actor_id: input.actorId, p_idempotency_key: input.idempotencyKey,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("CHECKOUT_FAILED");
  return {
    paymentId: row.payment_id, bookingId: row.booking_id, status: row.status,
    grossAmount: Number(row.gross_amount), pspReference: row.psp_reference, pspClaimed: row.psp_claimed === true,
  };
}

async function findExistingPspOrder(paymentId: string): Promise<PspOrder | "claimed" | null> {
  const { data, error } = await adminClient().from("payments").select("psp_reference, raw").eq("id", paymentId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const raw = (data.raw ?? {}) as Partial<PspOrder> & { webpay_state?: string };
  if (raw.token && raw.url && raw.buyOrder && raw.sessionId) {
    return { orderId: data.psp_reference, checkoutUrl: raw.url, token: raw.token, url: raw.url, buyOrder: raw.buyOrder, sessionId: raw.sessionId };
  }
  return raw.webpay_state === "claimed" ? "claimed" : null;
}

async function attachPspReference(paymentId: string, order: PspOrder): Promise<void> {
  const { data, error } = await adminClient().rpc("attach_payment_psp_order", {
    p_payment_id: paymentId,
    p_order: order,
  });
  if (error) throw error;
  const rows = Array.isArray(data) ? data : data ? [data] : [];
  if (rows.length !== 1 || rows[0]?.payment_id !== paymentId) throw new Error("PSP_PERSISTENCE_CONFLICT");
}

async function loadCommitContext(input: CommitInput): Promise<CommitContext> {
  await requireActiveActor(adminClient(), input.actorId);
  const { data, error } = await adminClient().rpc("get_payment_checkout", {
    p_payment_id: input.paymentId, p_actor_id: input.actorId, p_token: input.token,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("PAYMENT_NOT_FOUND");
  return { paymentId: row.payment_id, bookingId: row.booking_id, status: row.status, grossAmount: Number(row.gross_amount) };
}

async function recordCommitResult(input: CommitInput, result: PspResult): Promise<string> {
  const { data, error } = await adminClient().rpc("record_payment_checkout_result", {
    p_payment_id: input.paymentId, p_actor_id: input.actorId, p_token: input.token, p_result: result,
    p_action: input.action,
  });
  if (error) throw error;
  return String(data);
}

function mapError(error: unknown): { status: number; code: string; message: string } {
  const message = rpcMessage(error);
  if (message.includes("SUSPENDED_ACTOR")) return { status: 403, code: "SUSPENDED_ACTOR", message: "Tu cuenta está suspendida." };
  if (message.includes("BOOKING_NOT_FOUND")) return { status: 404, code: "BOOKING_NOT_FOUND", message: "Reserva no encontrada." };
  if (message.includes("BOOKING_FORBIDDEN")) return { status: 403, code: "FORBIDDEN", message: "No tienes permiso para esta reserva." };
  if (message.includes("BOOKING_NOT_PAYABLE")) return { status: 409, code: "BOOKING_NOT_PAYABLE", message: "La reserva no está en un estado que admita pago." };
  if (message.includes("PAYMENT_ALREADY_STARTED")) return { status: 409, code: "PAYMENT_ALREADY_STARTED", message: "Esta reserva ya tiene un pago en curso." };
  if (message.includes("BOOKING_STATE_CONFLICT")) return { status: 409, code: "BOOKING_STATE_CONFLICT", message: "La reserva cambió antes de completar el pago." };
  if (message.includes("PAYMENT_IDEMPOTENCY_MISMATCH")) return { status: 409, code: "PAYMENT_IDEMPOTENCY_MISMATCH", message: "La clave ya fue usada con otra solicitud." };
  if (message.includes("PAYMENT_RECONCILIATION_REQUIRED")) return { status: 409, code: "PAYMENT_RECONCILIATION_REQUIRED", message: "El pago está reservado y requiere reconciliación antes de reintentar." };
  if (message.includes("PAYMENT_TOKEN_MISMATCH")) return { status: 403, code: "PAYMENT_TOKEN_MISMATCH", message: "El token no corresponde a este pago." };
  if (message.includes("PSP_PERSISTENCE_CONFLICT")) return { status: 503, code: "PSP_PERSISTENCE_CONFLICT", message: "No se pudo confirmar la persistencia del pago." };
  if (message.includes("PAYMENT_RESULT_")) return { status: 502, code: "PAYMENT_RESULT_INVALID", message: "La respuesta de Webpay no coincide con el pago." };
  return { status: 500, code: "CHECKOUT_FAILED", message: "No se pudo iniciar el pago." };
}

export function createPaymentCheckoutHandler(dependencies: Dependencies = {}) {
  const authenticate = dependencies.verifyActor ?? verifyActor;
  const execute = dependencies.checkout ?? checkout;
  const psp = dependencies.pspClient ?? webpayClient;
  const findExisting = dependencies.findExistingPspOrder ?? findExistingPspOrder;
  const attachReference = dependencies.attachPspReference ?? attachPspReference;
  const loadContext = dependencies.loadCommitContext ?? loadCommitContext;
  const recordResult = dependencies.recordCommitResult ?? recordCommitResult;

  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    if (request.method !== "POST") return errorResponse(400, "INVALID_METHOD", "Método no permitido.");

    let input: ReturnType<typeof parseInput>;
    try { input = parseInput(await request.json(), request.headers.get("Idempotency-Key")); }
    catch (error) { const code = rpcMessage(error); return errorResponse(400, code === "INVALID_IDEMPOTENCY_KEY" ? code : "INVALID_INPUT", "Payload inválido."); }

    const actorId = await authenticate(request);
    if (!actorId) return errorResponse(401, "UNAUTHENTICATED", "Debes iniciar sesión.");

    if ("action" in input) {
      const actionInput = { ...input, actorId } as CommitInput;
      try {
        const context = await loadContext(actionInput);
        const result = actionInput.action === "commit"
          ? await psp.commit(actionInput.token).catch((error) => { if (rpcMessage(error) === "WEBPAY_TRANSACTION_ABORTED") return null; throw error; })
          : await psp.status(actionInput.token);
        if (!result) return response({ ok: true, data: { ...context, status: await recordResult({ ...actionInput, action: "abort" }, ABORTED_EVIDENCE) } }, 200);
        const status = await recordResult(actionInput, result);
        return response({ ok: true, data: { ...context, status, pspResponse: result } }, 200);
      } catch (error) { const mapped = mapError(error); return errorResponse(mapped.status, mapped.code, mapped.message); }
    }

    let result: CheckoutResult;
    try { result = await execute({ ...input, actorId } as CheckoutInput); }
    catch (error) { const mapped = mapError(error); return errorResponse(mapped.status, mapped.code, mapped.message); }

    try {
      const existing = await findExisting(result.paymentId);
      if (existing === "claimed" && !result.pspClaimed) return errorResponse(409, "PAYMENT_RECONCILIATION_REQUIRED", "El pago está reservado y requiere reconciliación antes de reintentar.");
      if (!existing && !result.pspClaimed) return errorResponse(409, "PAYMENT_RECONCILIATION_REQUIRED", "El pago no tiene una orden Webpay persistida.");
      const order = existing && existing !== "claimed"
        ? existing
        : await psp.createOrder({ paymentId: result.paymentId, amountClp: result.grossAmount, buyOrder: result.pspReference });
      if (!order.token || !order.url || !order.checkoutUrl) throw new Error("WEBPAY_INVALID_RESPONSE");
      if (!existing || existing === "claimed") await attachReference(result.paymentId, order);
      return response({ ok: true, data: { paymentId: result.paymentId, bookingId: result.bookingId, status: result.status, amountClp: result.grossAmount, pspOrder: order } }, 200);
    } catch (error) {
      const mapped = mapError(error);
      return errorResponse(mapped.code === "CHECKOUT_FAILED" ? 503 : mapped.status, mapped.code === "CHECKOUT_FAILED" ? "PSP_UNCERTAIN" : mapped.code, mapped.code === "CHECKOUT_FAILED" ? "La respuesta de Webpay quedó incierta; requiere reconciliación." : mapped.message);
    }
  };
}

if (import.meta.main) Deno.serve(createPaymentCheckoutHandler());
