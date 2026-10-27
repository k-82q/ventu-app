type PayoutAdapterConfig = { approved: boolean };

export function createPayoutAdapterHandler(config: PayoutAdapterConfig) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") return new Response(JSON.stringify({ ok: false, error: { code: "INVALID_METHOD" } }), { status: 405 });
    if (!config.approved) return new Response(JSON.stringify({ ok: false, error: { code: "PAYOUT_NOT_CONFIGURED" } }), { status: 503 });
    return new Response(JSON.stringify({ ok: false, error: { code: "PAYOUT_PROVIDER_UNIMPLEMENTED" } }), { status: 501 });
  };
}
