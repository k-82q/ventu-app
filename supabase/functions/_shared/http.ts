export class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const corsHeaders = {
  "access-control-allow-headers":
    "authorization, apikey, content-type, x-client-info, idempotency-key, x-retry-count, traceparent, tracestate, baggage",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-origin": "*",
};
const jsonHeaders = (correlationId: string) => ({
  ...corsHeaders,
  "content-type": "application/json",
  "x-correlation-id": correlationId,
});
export function preflightResponse(correlationId: string) {
  return new Response(null, {
    status: 204,
    headers: { ...corsHeaders, "x-correlation-id": correlationId },
  });
}
export function successResponse(
  data: unknown,
  correlationId: string,
  status = 200,
) {
  return new Response(
    JSON.stringify({
      ok: true,
      data,
      correlationId,
    }),
    {
      status,
      headers: jsonHeaders(correlationId),
    },
  );
}
export function errorResponse(error: HttpError, correlationId: string) {
  return new Response(
    JSON.stringify({
      ok: false,
      error: {
        code: error.code,
        message: error.message,
      },
      correlationId,
    }),
    {
      status: error.status,
      headers: jsonHeaders(correlationId),
    },
  );
}
export function internalErrorResponse(correlationId: string) {
  return errorResponse(
    new HttpError(500, "INTERNAL_ERROR", "Ocurrió un error interno."),
    correlationId,
  );
}
