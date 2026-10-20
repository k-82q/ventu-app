export type DeliveryResult =
  | {
    kind: "delivered";
    providerMessageId?: string;
    invalidTokenIds?: string[];
    errorCode?: string;
    errorTokenIds?: string[];
  }
  | {
    kind: "retry";
    code: string;
    retryTokenIds?: string[];
    invalidTokenIds?: string[];
    errorTokenIds?: string[];
  }
  | {
    kind: "resend";
    tokenIds: string[];
    invalidTokenIds: string[];
    errorTokenIds?: string[];
  }
  | {
    kind: "failed";
    code: string;
    invalidTokenIds?: string[];
    errorTokenIds?: string[];
  };

export type PushToken = { id: string; expoToken: string };
export type PushTicket = { tokenId: string; ticketId: string };

export type PushTicketResult = DeliveryResult | {
  kind: "accepted";
  tickets: PushTicket[];
  invalidTokenIds: string[];
  retryTokenIds?: string[];
  errorTokenIds?: string[];
};

export type Fetcher = typeof fetch;

export type OutboxChannel = "in_app" | "email" | "push";

export type ClaimedOutboxEvent = {
  id: string;
  type: string;
  recipient_id: string;
  channel: OutboxChannel;
  template_key: string;
  payload: Record<string, unknown>;
  attempts: number;
  lease_token: string;
  provider_message_id: string | null;
  provider_response:
    | {
      tickets?: PushTicket[];
      retryTokenIds?: string[];
      errorTokenIds?: string[];
      errorCode?: string;
    }
    | null;
  recipient_email: string | null;
  push_tokens: PushToken[];
};

export type AckSuccessInput = {
  eventId: string;
  leaseToken: string;
  providerMessageId?: string;
  providerResponse?: {
    tickets: PushTicket[];
    retryTokenIds?: string[];
    errorTokenIds?: string[];
    errorCode?: string;
  };
  awaitReceipt?: boolean;
  title?: string;
  body?: string;
  deeplink?: string;
  kind?: "booking" | "payment" | "system";
  invalidTokenIds?: string[];
};

export type AckFailureInput = {
  eventId: string;
  leaseToken: string;
  errorCode: string;
  permanent: boolean;
  invalidTokenIds: string[];
  retryTokenIds?: string[];
  errorTokenIds?: string[];
};

export type OutboxStore = {
  claim: () => Promise<ClaimedOutboxEvent[]>;
  redactExpiredConfirmations?: () => Promise<number>;
  ackSuccess: (input: AckSuccessInput) => Promise<boolean>;
  ackFailure: (input: AckFailureInput) => Promise<boolean>;
};

export type WorkerTransports = {
  sendEmail: (
    input: { eventId: string; to: string; subject: string; text: string },
  ) => Promise<DeliveryResult>;
  sendPush: (input: {
    title: string;
    body: string;
    data: Record<string, unknown>;
    tokens: PushToken[];
  }) => Promise<PushTicketResult>;
  checkPushReceipts: (tickets: PushTicket[]) => Promise<DeliveryResult>;
};
