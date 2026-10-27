const CORRELATION_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
type LogFields = { method?: string; path?: string; status?: number; durationMs?: number; code?: string };
export function resolveCorrelationId(request: Request): string {
  const correlationId = request.headers.get("x-correlation-id");
  return correlationId && CORRELATION_ID_PATTERN.test(correlationId) ? correlationId : crypto.randomUUID();
}
export function createLogger(correlationId: string, sink?: (line: string) => void) {
  const write = (level: "info" | "error", event: string, fields?: LogFields) => (sink ?? console.log)(JSON.stringify({
      level,
      event,
      correlationId,
      method: fields?.method,
      path: fields?.path,
      status: fields?.status,
      durationMs: fields?.durationMs,
      code: fields?.code
    }));
  return {
    info: (event: string, fields?: LogFields) => write("info", event, fields),
    error: (event: string, fields?: LogFields) => write("error", event, fields)
  };
}
