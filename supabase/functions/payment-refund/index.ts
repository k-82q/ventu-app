import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { type PspResult, webpayClient } from "../_shared/webpay-client.ts";
import { requireIdempotencyKey } from "../_shared/idempotency.ts";
import { corsHeaders as sharedCorsHeaders } from "../_shared/http.ts";
import { validateRefundRecovery, validateRefundResponse } from "./policy.ts";

type RefundStatus =
  | "pending"
  | "processing"
  | "succeeded"
  | "failed"
  | "unknown";
type PspRefundClient = {
  status: (token: string) => Promise<PspResult>;
  refund: (token: string, amountClp: number) => Promise<PspResult>;
};
type RefundIntent = {
  refundId: string;
  paymentId: string;
  amountClp: number;
  reason: string;
  status: RefundStatus;
  pspToken: string | null;
  pspBalanceBefore: number | null;
};
type Claim = {
  claimed: boolean;
  refundId: string;
  status: RefundStatus;
  paymentId: string;
  amountClp: number;
  pspToken: string | null;
  pspBalanceBefore: number | null;
};
type Dependencies = {
  verifyActor?: (request: Request) => Promise<string | null>;
  createIntent?: (
    input: {
      paymentId: string;
      actorId: string;
      key: string;
      amountClp: number;
      reason: string;
    },
  ) => Promise<RefundIntent>;
  getIntent?: (refundId: string, actorId: string) => Promise<RefundIntent>;
  claim?: (
    refundId: string,
    actorId: string,
    status: string | null,
    balance: number | null,
  ) => Promise<Claim>;
  apply?: (
    input: {
      refundId: string;
      status: "succeeded" | "failed" | "unknown";
      response: PspResult;
      code: string | null;
      message: string | null;
      balance: number | null;
    },
  ) => Promise<RefundStatus>;
  psp?: PspRefundClient;
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const corsHeaders = {
  ...sharedCorsHeaders,
  "Content-Type": "application/json",
};

function response(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}
function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
function numberValue(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value)
    ? value
    : typeof value === "string" && /^\d+$/.test(value)
    ? Number(value)
    : null;
}
function publicData(row: RefundIntent | Claim) {
  return {
    refundId: row.refundId,
    paymentId: row.paymentId,
    amountClp: row.amountClp,
    status: row.status,
  };
}

async function verifyActor(request: Request): Promise<string | null> {
  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return null;
  const token = authorization.slice(7).trim();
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
async function createIntent(
  input: {
    paymentId: string;
    actorId: string;
    key: string;
    amountClp: number;
    reason: string;
  },
): Promise<RefundIntent> {
  const { data, error } = await adminClient().rpc("create_payment_refund", {
    p_payment_id: input.paymentId,
    p_actor_id: input.actorId,
    p_idempotency_key: input.key,
    p_amount_clp: input.amountClp,
    p_reason: input.reason,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("REFUND_CREATE_FAILED");
  return {
    refundId: row.refund_id,
    paymentId: row.payment_id,
    amountClp: Number(row.amount_clp),
    reason: row.reason,
    status: row.status,
    pspToken: row.psp_token,
    pspBalanceBefore: numberValue(row.psp_balance_before),
  };
}
async function getIntent(
  refundId: string,
  actorId: string,
): Promise<RefundIntent> {
  const { data, error } = await adminClient().rpc("get_payment_refund", {
    p_refund_id: refundId,
    p_actor_id: actorId,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("REFUND_NOT_FOUND");
  return {
    refundId: row.refund_id,
    paymentId: row.payment_id,
    amountClp: Number(row.amount_clp),
    reason: row.reason,
    status: row.status,
    pspToken: row.psp_token,
    pspBalanceBefore: numberValue(row.psp_balance_before),
  };
}
async function claim(
  refundId: string,
  actorId: string,
  status: string | null,
  balance: number | null,
): Promise<Claim> {
  const { data, error } = await adminClient().rpc("claim_payment_refund", {
    p_refund_id: refundId,
    p_actor_id: actorId,
    p_psp_status_before: status,
    p_psp_balance_before: balance,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("REFUND_CLAIM_FAILED");
  return {
    claimed: row.claimed === true,
    refundId: row.refund_id,
    status: row.status,
    paymentId: row.payment_id,
    amountClp: Number(row.amount_clp),
    pspToken: row.psp_token,
    pspBalanceBefore: numberValue(row.psp_balance_before),
  };
}
async function apply(
  input: {
    refundId: string;
    status: "succeeded" | "failed" | "unknown";
    response: PspResult;
    code: string | null;
    message: string | null;
    balance: number | null;
  },
): Promise<RefundStatus> {
  const { data, error } = await adminClient().rpc("apply_payment_refund", {
    p_refund_id: input.refundId,
    p_status: input.status,
    p_psp_response: input.response,
    p_error_code: input.code,
    p_error_message: input.message,
    p_psp_balance_after: input.balance,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("REFUND_APPLY_FAILED");
  return row.status;
}

function parseBody(
  body: unknown,
): {
  action: "request" | "recover" | "process";
  paymentId?: string;
  amountClp?: number;
  reason?: string;
  refundId?: string;
} {
  if (!body || typeof body !== "object") throw new Error("INVALID_INPUT");
  const input = body as Record<string, unknown>;
  const action = input.action === undefined ? "request" : input.action;
  if (action !== "request" && action !== "recover" && action !== "process") {
    throw new Error("INVALID_INPUT");
  }
  if (action === "recover" || action === "process") {
    if (typeof input.refundId !== "string" || !UUID.test(input.refundId)) {
      throw new Error("INVALID_INPUT");
    }
    return { action, refundId: input.refundId };
  }
  if (
    typeof input.paymentId !== "string" || !UUID.test(input.paymentId) ||
    typeof input.amountClp !== "number" ||
    !Number.isSafeInteger(input.amountClp) || input.amountClp <= 0 ||
    typeof input.reason !== "string" || !input.reason.trim()
  ) throw new Error("INVALID_INPUT");
  return {
    action,
    paymentId: input.paymentId,
    amountClp: input.amountClp,
    reason: input.reason.trim(),
  };
}

async function requestRefund(
  body: ReturnType<typeof parseBody>,
  actorId: string,
  key: string,
  deps: Required<
    Pick<Dependencies, "createIntent" | "claim" | "apply" | "psp">
  >,
) {
  const intent = await deps.createIntent({
    paymentId: body.paymentId!,
    actorId,
    key,
    amountClp: body.amountClp!,
    reason: body.reason!,
  });
  return processIntent(intent, actorId, deps);
}

async function processIntent(
  intent: RefundIntent,
  actorId: string,
  deps: Required<Pick<Dependencies, "claim" | "apply" | "psp">>,
) {
  if (intent.status !== "pending" || !intent.pspToken) {
    return response(
      { ok: true, data: publicData(intent) },
      intent.status === "succeeded" ? 200 : 202,
    );
  }
  let before: PspResult;
  try {
    before = await deps.psp.status(intent.pspToken);
  } catch {
    const status = await deps.apply({
      refundId: intent.refundId,
      status: "unknown",
      response: {},
      code: "PSP_STATUS_UNKNOWN",
      message: "No se pudo consultar el estado previo.",
      balance: null,
    });
    return response(
      { ok: false, data: { ...publicData(intent), status } },
      202,
    );
  }
  const claimResult = await deps.claim(
    intent.refundId,
    actorId,
    typeof before.status === "string" ? before.status : null,
    numberValue(before.balance),
  );
  if (!claimResult.claimed) {
    return response(
      { ok: true, data: publicData(claimResult) },
      claimResult.status === "succeeded" ? 200 : 202,
    );
  }
  try {
    const refund = await deps.psp.refund(intent.pspToken, intent.amountClp);
    validateRefundResponse(refund, intent.amountClp);
    let status: RefundStatus;
    try {
      status = await deps.apply({
        refundId: intent.refundId,
        status: "succeeded",
        response: refund,
        code: null,
        message: null,
        balance: numberValue(refund.balance),
      });
    } catch {
      return response({
        ok: false,
        data: { ...publicData(intent), status: "processing" },
        error: { code: "REFUND_RECONCILIATION_REQUIRED" },
      }, 202);
    }
    return response({ ok: true, data: { ...publicData(intent), status } }, 200);
  } catch (error) {
    const code = message(error);
    if (
      code === "PSP_REFUND_REJECTED" || code === "PSP_REFUND_AMOUNT_MISMATCH"
    ) {
      const status = await deps.apply({
        refundId: intent.refundId,
        status: "failed",
        response: {},
        code,
        message: "Webpay rechazó el reembolso.",
        balance: null,
      });
      return response({
        ok: false,
        data: { ...publicData(intent), status },
        error: { code },
      }, 502);
    }
    const status = await deps.apply({
      refundId: intent.refundId,
      status: "unknown",
      response: {},
      code: "PSP_REFUND_UNKNOWN",
      message: "Resultado externo no concluyente; requiere reconciliación.",
      balance: null,
    });
    return response({
      ok: false,
      data: { ...publicData(intent), status },
      error: { code: "REFUND_RECONCILIATION_REQUIRED" },
    }, 202);
  }
}

async function processExistingRefund(
  body: ReturnType<typeof parseBody>,
  actorId: string,
  deps: Required<Pick<Dependencies, "getIntent" | "claim" | "apply" | "psp">>,
) {
  return processIntent(
    await deps.getIntent(body.refundId!, actorId),
    actorId,
    deps,
  );
}

async function recoverRefund(
  body: ReturnType<typeof parseBody>,
  actorId: string,
  deps: Required<Pick<Dependencies, "claim" | "apply" | "psp">>,
) {
  const current = await deps.claim(body.refundId!, actorId, null, null);
  if (current.status === "succeeded" || current.status === "failed") {
    return response({ ok: true, data: publicData(current) }, 200);
  }
  if (!current.pspToken) throw new Error("REFUND_PSP_TOKEN_MISSING");
  const status = await deps.psp.status(current.pspToken);
  const after = numberValue(status.balance);
  try {
    const recovery = validateRefundRecovery(
      typeof status.status === "string" ? status.status : "",
      current.pspBalanceBefore,
      after,
      current.amountClp,
    );
    const applied = await deps.apply({
      refundId: body.refundId!,
      status: "succeeded",
      response: recovery,
      code: null,
      message: null,
      balance: after,
    });
    return response({
      ok: true,
      data: { ...publicData(current), status: applied },
    }, 200);
  } catch (error) {
    if (message(error) !== "REFUND_RECONCILIATION_REQUIRED") throw error;
  }
  return response({
    ok: false,
    data: { ...publicData(current), status: current.status },
    error: { code: "REFUND_RECONCILIATION_REQUIRED" },
  }, 202);
}

export function createPaymentRefundHandler(dependencies: Dependencies = {}) {
  const deps = {
    verifyActor: dependencies.verifyActor ?? verifyActor,
    createIntent: dependencies.createIntent ?? createIntent,
    getIntent: dependencies.getIntent ?? getIntent,
    claim: dependencies.claim ?? claim,
    apply: dependencies.apply ?? apply,
    psp: dependencies.psp ??
      { status: webpayClient.status, refund: webpayClient.refund! },
  };
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (request.method !== "POST") {
      return response({ ok: false, error: { code: "INVALID_METHOD" } }, 405);
    }
    let body: ReturnType<typeof parseBody>;
    try {
      body = parseBody(await request.json());
    } catch {
      return response({ ok: false, error: { code: "INVALID_INPUT" } }, 400);
    }
    const actorId = await deps.verifyActor(request);
    if (!actorId) {
      return response({ ok: false, error: { code: "UNAUTHENTICATED" } }, 401);
    }
    try {
      const key = requireIdempotencyKey(request);
      return body.action === "recover"
        ? await recoverRefund(body, actorId, deps)
        : body.action === "process"
        ? await processExistingRefund(body, actorId, deps)
        : await requestRefund(body, actorId, key, deps);
    } catch (error) {
      const code = message(error);
      const status = code.includes("ADMIN_REQUIRED")
        ? 403
        : code.includes("NOT_FOUND")
        ? 404
        : code.includes("IDEMPOTENCY") || code.includes("EXCEEDS") ||
            code.includes("NOT_REFUNDABLE") || code.includes("RECONCILIATION")
        ? 409
        : code.includes("IDEMPOTENCY_KEY") || code.includes("INVALID")
        ? 400
        : 500;
      return response({
        ok: false,
        error: { code, message: "No se pudo procesar el reembolso." },
      }, status);
    }
  };
}

if (import.meta.main) Deno.serve(createPaymentRefundHandler());
