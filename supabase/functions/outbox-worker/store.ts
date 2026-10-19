import type {
  AckFailureInput,
  AckSuccessInput,
  ClaimedOutboxEvent,
  OutboxStore,
} from "./types.ts";

type RpcResult = { data: unknown; error: unknown };
export type RpcClient = {
  rpc: (name: string, args: Record<string, unknown>) => PromiseLike<RpcResult>;
};

async function call(
  client: RpcClient,
  name: string,
  args: Record<string, unknown>,
) {
  const { data, error } = await client.rpc(name, args);
  if (error) throw new Error(`OUTBOX_RPC_FAILED:${name}`);
  return data;
}

export function createRpcOutboxStore(
  client: RpcClient,
  workerId: string,
  batchSize: number,
): OutboxStore {
  return {
    async redactExpiredConfirmations() {
      const data = await call(client, "redact_expired_confirmation_notifications", {
        p_confirmation_id: null,
      });
      if (typeof data !== "number") {
        throw new Error("OUTBOX_RPC_INVALID:redact_expired_confirmation_notifications");
      }
      return data;
    },
    async claim() {
      const data = await call(client, "claim_outbox_events", {
        p_worker_id: workerId,
        p_limit: batchSize,
        p_lease_seconds: 120,
      });
      if (!Array.isArray(data)) {
        throw new Error("OUTBOX_RPC_INVALID:claim_outbox_events");
      }
      return data as ClaimedOutboxEvent[];
    },
    async ackSuccess(input: AckSuccessInput) {
      const data = await call(client, "ack_outbox_success", {
        p_event_id: input.eventId,
        p_lease_token: input.leaseToken,
        p_provider_message_id: input.providerMessageId ?? null,
        p_provider_response: input.providerResponse ?? null,
        p_await_receipt: input.awaitReceipt ?? false,
        p_title: input.title ?? null,
        p_body: input.body ?? null,
        p_deeplink: input.deeplink ?? null,
        p_kind: input.kind ?? null,
        p_invalid_token_ids: input.invalidTokenIds ?? [],
      });
      return data === true;
    },
    async ackFailure(input: AckFailureInput) {
      const data = await call(client, "ack_outbox_failure", {
        p_event_id: input.eventId,
        p_lease_token: input.leaseToken,
        p_error_code: input.errorCode,
        p_permanent: input.permanent,
        p_invalid_token_ids: input.invalidTokenIds,
        p_retry_token_ids: input.retryTokenIds ?? [],
        p_error_token_ids: input.errorTokenIds ?? [],
      });
      return data === true;
    },
  };
}
