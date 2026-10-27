import { HttpError } from "./http.ts";
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const invalidKey = ()=>new HttpError(400, "INVALID_IDEMPOTENCY_KEY", "Idempotency-Key inválida.");
export function readIdempotencyKey(request: Request): string | null {
  const key = request.headers.get("idempotency-key");
  if (key === null) return null;
  if (!IDEMPOTENCY_KEY_PATTERN.test(key)) throw invalidKey();
  return key;
}
export function requireIdempotencyKey(request: Request): string {
  const key = readIdempotencyKey(request);
  if (key !== null) return key;
  throw new HttpError(400, "IDEMPOTENCY_KEY_REQUIRED", "Idempotency-Key requerida.");
}
