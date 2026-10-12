// OBS-58: verificación de firma HMAC del webhook de pago. El cuerpo se firma
// crudo (antes de cualquier parseo JSON); re-serializarlo rompe la firma, así
// que el llamador debe pasar el texto exacto recibido.

import { timingSafeEqualHex } from "../confirmation-codes/crypto.ts";

export type SignatureFailureReason = "MISSING_SIGNATURE" | "INVALID_SIGNATURE" | "TIMESTAMP_SKEW";

export type SignatureCheck =
  | { ok: true }
  | { ok: false; reason: SignatureFailureReason };

export type VerifySignatureInput = {
  rawBody: string;
  header: string | null;
  secret: string;
  now: Date;
  toleranceSeconds: number;
};

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

// Formato `t=<unix_seconds>,v1=<hmac_hex>` (genérico, sin asumir un PSP concreto:
// mismo criterio que psp_reference en payments, ADR-002).
function parseSignatureHeader(header: string): { timestamp: number; signature: string } | null {
  let timestamp: number | null = null;
  let signature: string | null = null;
  for (const part of header.split(",")) {
    const [key, value] = part.split("=");
    if (key?.trim() === "t" && value) timestamp = Number.parseInt(value.trim(), 10);
    if (key?.trim() === "v1" && value) signature = value.trim();
  }
  if (timestamp === null || !Number.isInteger(timestamp) || !signature) return null;
  return { timestamp, signature };
}

export async function verifyWebhookSignature(input: VerifySignatureInput): Promise<SignatureCheck> {
  if (!input.header) return { ok: false, reason: "MISSING_SIGNATURE" };

  const parsed = parseSignatureHeader(input.header);
  if (!parsed) return { ok: false, reason: "MISSING_SIGNATURE" };

  const nowSeconds = Math.floor(input.now.getTime() / 1000);
  if (Math.abs(nowSeconds - parsed.timestamp) > input.toleranceSeconds) {
    return { ok: false, reason: "TIMESTAMP_SKEW" };
  }

  const expected = await hmacSha256Hex(input.secret, `${parsed.timestamp}.${input.rawBody}`);
  if (!timingSafeEqualHex(expected, parsed.signature)) {
    return { ok: false, reason: "INVALID_SIGNATURE" };
  }
  return { ok: true };
}
