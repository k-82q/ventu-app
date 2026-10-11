import type { DeliveryResult, Fetcher } from "./types.ts";

type ResendInput = {
  eventId: string;
  to: string;
  subject: string;
  text: string;
};

type ResendConfig = { apiKey: string; from: string };

export function resendIdempotencyKey(eventId: string): string {
  return `outbox/${eventId}`;
}

export async function sendResendEmail(
  input: ResendInput,
  config: ResendConfig,
  fetcher: Fetcher = fetch,
): Promise<DeliveryResult> {
  if (!config.apiKey || !config.from) {
    return { kind: "failed", code: "RESEND_NOT_CONFIGURED" };
  }
  if (!input.to) return { kind: "failed", code: "EMAIL_RECIPIENT_MISSING" };

  let response: Response;
  try {
    response = await fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": resendIdempotencyKey(input.eventId),
      },
      body: JSON.stringify({
        from: config.from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (_error) {
    return { kind: "retry", code: "RESEND_NETWORK_ERROR" };
  }

  if (response.status === 429 || response.status >= 500) {
    return { kind: "retry", code: "RESEND_UNAVAILABLE" };
  }
  if (response.status === 409) {
    const error = await response.json().catch(() => null) as
      | { name?: unknown }
      | null;
    return error?.name === "concurrent_idempotent_requests"
      ? { kind: "retry", code: "RESEND_IDEMPOTENCY_IN_PROGRESS" }
      : { kind: "failed", code: "RESEND_IDEMPOTENCY_MISMATCH" };
  }
  if (!response.ok) return { kind: "failed", code: "RESEND_REJECTED" };
  const body = await response.json().catch(() => null) as
    | { id?: unknown }
    | null;
  if (typeof body?.id !== "string") {
    return { kind: "retry", code: "RESEND_INVALID_RESPONSE" };
  }
  return { kind: "delivered", providerMessageId: body.id };
}
