// Webpay Plus REST client. Credentials are read only inside the Edge Function.

export type PspOrder = {
  orderId: string;
  checkoutUrl: string;
  token: string;
  url: string;
  buyOrder: string;
  sessionId: string;
};

export type PspResult = Record<string, unknown>;

export type PspClient = {
  createOrder(input: { paymentId: string; amountClp: number; buyOrder: string }): Promise<PspOrder>;
  commit(token: string): Promise<PspResult>;
  status(token: string): Promise<PspResult>;
  refund?(token: string, amountClp: number): Promise<PspResult>;
};

function required(name: string): string {
  const value = Deno.env.get(name)?.trim();
  if (!value) throw new Error(`MISSING_ENV_${name}`);
  return value;
}

function apiBase(): string {
  const environment = (Deno.env.get("WEBPAY_ENVIRONMENT") ?? "integration").toLowerCase();
  if (environment === "integration") return "https://webpay3gint.transbank.cl/rswebpaytransaction/api/webpay/v1.2/transactions";
  if (environment === "production") return "https://webpay3g.transbank.cl/rswebpaytransaction/api/webpay/v1.2/transactions";
  throw new Error("INVALID_WEBPAY_ENVIRONMENT");
}

function headers(): HeadersInit {
  return {
    "Content-Type": "application/json",
    "Tbk-Api-Key-Id": required("WEBPAY_COMMERCE_CODE"),
    "Tbk-Api-Key-Secret": required("WEBPAY_API_KEY"),
  };
}

// Refunds observed in the Transbank sandbox took ~12 s; cutting them at 10 s
// left refunds applied in Webpay but recorded as unknown (reserva A).
const DEFAULT_TIMEOUT_MS = 10_000;
const REFUND_TIMEOUT_MS = 30_000;

async function request(path: string, init: RequestInit, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<PspResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${apiBase()}${path}`, {
      ...init,
      headers: { ...headers(), ...(init.headers ?? {}) },
      signal: controller.signal,
    });
    const body = await response.json().catch(() => null);
    if (response.status === 422 && /invalid finished state: aborted/i.test(String(body?.error_message ?? ""))) {
      throw new Error("WEBPAY_TRANSACTION_ABORTED");
    }
    if (!response.ok || !body || typeof body !== "object") throw new Error("WEBPAY_REQUEST_FAILED");
    return body as PspResult;
  } finally {
    clearTimeout(timeout);
  }
}

function text(body: PspResult, key: string): string {
  const value = body[key];
  if (typeof value !== "string" || !value) throw new Error("WEBPAY_INVALID_RESPONSE");
  return value;
}

export const webpayClient: PspClient = {
  async createOrder({ paymentId, amountClp, buyOrder }) {
    const sessionId = `vnt-${paymentId}`;
    const body = await request("", {
      method: "POST",
      body: JSON.stringify({
        buy_order: buyOrder,
        session_id: sessionId,
        amount: amountClp,
        return_url: required("WEBPAY_RETURN_URL"),
      }),
    });
    const token = text(body, "token");
    const url = text(body, "url");
    return { orderId: buyOrder, checkoutUrl: url, token, url, buyOrder, sessionId };
  },
  commit(token) {
    return request(`/${encodeURIComponent(token)}`, { method: "PUT", body: "{}" });
  },
  status(token) {
    return request(`/${encodeURIComponent(token)}`, { method: "GET" });
  },
  refund(token, amountClp) {
    return request(`/${encodeURIComponent(token)}/refunds`, {
      method: "POST",
      body: JSON.stringify({ amount: amountClp }),
    }, REFUND_TIMEOUT_MS);
  },
};
