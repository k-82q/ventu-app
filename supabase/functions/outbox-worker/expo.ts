import type {
  DeliveryResult,
  Fetcher,
  PushTicket,
  PushTicketResult,
  PushToken,
} from "./types.ts";

type ExpoConfig = { accessToken?: string };
type PushInput = {
  title: string;
  body: string;
  data: Record<string, unknown>;
  tokens: PushToken[];
};
type ExpoItem = {
  status?: unknown;
  id?: unknown;
  details?: { error?: unknown };
};

function headers(config: ExpoConfig) {
  const value: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (config.accessToken) value.Authorization = `Bearer ${config.accessToken}`;
  return value;
}

function httpFailure(status: number): DeliveryResult | null {
  if (status === 429 || status >= 500) {
    return { kind: "retry", code: "EXPO_UNAVAILABLE" };
  }
  if (status >= 400) return { kind: "failed", code: "EXPO_REJECTED" };
  return null;
}

async function postJson(
  url: string,
  body: unknown,
  config: ExpoConfig,
  fetcher: Fetcher,
) {
  try {
    const response = await fetcher(url, {
      method: "POST",
      headers: headers(config),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    return {
      response,
      body: await response.json().catch(() => null) as unknown,
    };
  } catch (_error) {
    return null;
  }
}

export async function sendExpoPush(
  input: PushInput,
  config: ExpoConfig,
  fetcher: Fetcher = fetch,
): Promise<PushTicketResult> {
  if (!input.tokens.length) return { kind: "failed", code: "PUSH_NO_TOKENS" };
  if (input.tokens.length > 100) {
    const results = await Promise.all(
      Array.from(
        { length: Math.ceil(input.tokens.length / 100) },
        (_, index) =>
          sendExpoPush(
            {
              ...input,
              tokens: input.tokens.slice(index * 100, (index + 1) * 100),
            },
            config,
            fetcher,
          ),
      ).map(async (promise, index) => {
        const result = await promise;
        const tokenIds = input.tokens.slice(index * 100, (index + 1) * 100)
          .map((token) => token.id);
        if (result.kind === "retry" && !result.retryTokenIds?.length) {
          return { ...result, retryTokenIds: tokenIds };
        }
        if (result.kind === "failed" && !result.errorTokenIds?.length) {
          return { ...result, errorTokenIds: tokenIds };
        }
        return result;
      }),
    );
    const accepted = results.filter((result) => result.kind === "accepted");
    if (accepted.length) {
      return {
        kind: "accepted",
        tickets: accepted.flatMap((result) =>
          result.kind === "accepted" ? result.tickets : []
        ),
        invalidTokenIds: results.flatMap((result) =>
          result.invalidTokenIds ?? []
        ),
        retryTokenIds: results.flatMap((result) =>
          result.kind === "accepted"
            ? result.retryTokenIds ?? []
            : result.kind === "retry"
            ? result.retryTokenIds ?? []
            : []
        ),
        errorTokenIds: results.flatMap((result) =>
          result.kind === "accepted"
            ? result.errorTokenIds ?? []
            : result.kind === "retry"
            ? result.errorTokenIds ?? []
            : result.kind === "failed"
            ? result.errorTokenIds ?? []
            : []
        ),
      };
    }
    const retryTokenIds = results.flatMap((result) =>
      result.kind === "retry" ? result.retryTokenIds ?? [] : []
    );
    if (retryTokenIds.length) {
      const retry = results.find((result) => result.kind === "retry");
      return {
        kind: "retry",
        code: retry?.kind === "retry" ? retry.code : "EXPO_UNAVAILABLE",
        retryTokenIds,
        invalidTokenIds: results.flatMap((result) =>
          result.invalidTokenIds ?? []
        ),
        errorTokenIds: results.flatMap((result) => result.errorTokenIds ?? []),
      };
    }
    const errorTokenIds = results.flatMap((result) =>
      result.errorTokenIds ?? []
    );
    if (errorTokenIds.length) {
      const failed = results.find((result) => result.kind === "failed");
      return {
        kind: "failed",
        code: failed?.kind === "failed" ? failed.code : "EXPO_TICKET_UNKNOWN",
        invalidTokenIds: results.flatMap((result) =>
          result.invalidTokenIds ?? []
        ),
        errorTokenIds,
      };
    }
    const invalidTokenIds = results.flatMap((result) =>
      result.invalidTokenIds ?? []
    );
    return {
      kind: "failed",
      code: invalidTokenIds.length === input.tokens.length
        ? "PUSH_NO_REGISTERED_DEVICE"
        : "EXPO_TICKET_UNKNOWN",
      invalidTokenIds,
    };
  }
  const messages = input.tokens.map((token) => ({
    to: token.expoToken,
    title: input.title,
    body: input.body,
    data: input.data,
  }));
  const posted = await postJson(
    "https://exp.host/--/api/v2/push/send",
    messages,
    config,
    fetcher,
  );
  if (!posted) return { kind: "retry", code: "EXPO_NETWORK_ERROR" };
  const failure = httpFailure(posted.response.status);
  if (failure) return failure;
  const items = (posted.body as { data?: unknown })?.data;
  if (!Array.isArray(items) || items.length !== input.tokens.length) {
    return { kind: "retry", code: "EXPO_INVALID_RESPONSE" };
  }
  const tickets: PushTicket[] = [];
  const invalidTokenIds: string[] = [];
  const retryTokenIds: string[] = [];
  const errorTokenIds: string[] = [];
  items.forEach((item: ExpoItem, index) => {
    if (item.status === "ok" && typeof item.id === "string") {
      tickets.push({ tokenId: input.tokens[index].id, ticketId: item.id });
    } else if (item.details?.error === "DeviceNotRegistered") {
      invalidTokenIds.push(input.tokens[index].id);
    } else if (item.details?.error === "MessageRateExceeded") {
      retryTokenIds.push(input.tokens[index].id);
    } else {
      errorTokenIds.push(input.tokens[index].id);
    }
  });
  if (!tickets.length) {
    if (retryTokenIds.length) {
      return {
        kind: "retry",
        code: "EXPO_TICKET_RETRY",
        retryTokenIds,
        invalidTokenIds,
        errorTokenIds,
      };
    }
    if (errorTokenIds.length) {
      return { kind: "failed", code: "EXPO_TICKET_UNKNOWN", invalidTokenIds };
    }
    return {
      kind: "failed",
      code: "PUSH_NO_REGISTERED_DEVICE",
      invalidTokenIds,
    };
  }
  return {
    kind: "accepted",
    tickets,
    invalidTokenIds,
    ...(retryTokenIds.length ? { retryTokenIds } : {}),
    ...(errorTokenIds.length ? { errorTokenIds } : {}),
  };
}

export async function checkExpoReceipts(
  tickets: PushTicket[],
  config: ExpoConfig,
  fetcher: Fetcher = fetch,
): Promise<DeliveryResult> {
  const posted = await postJson(
    "https://exp.host/--/api/v2/push/getReceipts",
    { ids: tickets.map((ticket) => ticket.ticketId) },
    config,
    fetcher,
  );
  if (!posted) return { kind: "retry", code: "EXPO_NETWORK_ERROR" };
  const failure = httpFailure(posted.response.status);
  if (failure) return failure;
  const data = (posted.body as { data?: Record<string, ExpoItem> })?.data ?? {};
  if (tickets.some((ticket) => !data[ticket.ticketId])) {
    return { kind: "retry", code: "PUSH_RECEIPT_PENDING" };
  }
  const invalidTokenIds = tickets
    .filter((ticket) =>
      data[ticket.ticketId]?.details?.error === "DeviceNotRegistered"
    )
    .map((ticket) => ticket.tokenId);
  const retryTokenIds = tickets
    .filter((ticket) =>
      data[ticket.ticketId]?.details?.error === "MessageRateExceeded"
    )
    .map((ticket) => ticket.tokenId);
  if (retryTokenIds.length) {
    return { kind: "resend", tokenIds: retryTokenIds, invalidTokenIds };
  }
  const errorTickets = tickets.filter((ticket) => {
    const receipt = data[ticket.ticketId];
    return receipt?.status !== "ok" &&
      receipt?.details?.error !== "DeviceNotRegistered" &&
      receipt?.details?.error !== "MessageRateExceeded";
  });
  const errorTokenIds = errorTickets.map((ticket) => ticket.tokenId);
  const permanentError = errorTickets.some((ticket) =>
    typeof data[ticket.ticketId]?.details?.error === "string"
  );
  const delivered =
    tickets.filter((ticket) => data[ticket.ticketId]?.status === "ok").length;
  if (delivered) {
    return {
      kind: "delivered",
      invalidTokenIds,
      ...(errorTokenIds.length
        ? {
          errorCode: permanentError
            ? "PUSH_RECEIPT_REJECTED"
            : "PUSH_RECEIPT_UNKNOWN",
          errorTokenIds,
        }
        : {}),
    };
  }
  return invalidTokenIds.length === tickets.length
    ? { kind: "failed", code: "PUSH_NO_REGISTERED_DEVICE", invalidTokenIds }
    : { kind: "failed", code: "PUSH_RECEIPT_REJECTED", invalidTokenIds };
}
