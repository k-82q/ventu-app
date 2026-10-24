import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1";
import {
  createSupportCaseHandler,
  hasValidEvidenceMagic,
  mapRpcResult,
  runSupportCaseCommand,
  type SupportCaseCommandInput,
  type SupportCaseCommandResult,
} from "../support-case-command/index.ts";

const ACTOR_ID = "41000000-0000-4000-8000-000000000001";
const BOOKING_ID = "52000000-0000-4000-8000-000000000001";
const CASE_ID = "63000000-0000-4000-8000-000000000001";

const result: SupportCaseCommandResult = {
  action: "create",
  caseId: CASE_ID,
  status: "open",
  payoutHold: true,
};

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/support-case-command", {
    method: "POST",
    headers: { Authorization: "Bearer token", "Idempotency-Key": "case-key-1", ...headers },
    body: JSON.stringify(body),
  });
}

function deps(command = (_input: SupportCaseCommandInput) => Promise.resolve(result)) {
  return {
    verifyActor: () => Promise.resolve(ACTOR_ID),
    command,
  };
}

Deno.test("derives actor and forwards create without trusting payoutHold", async () => {
  let received: SupportCaseCommandInput | undefined;
  const handler = createSupportCaseHandler({
    ...deps((input) => {
      received = input;
      return Promise.resolve(result);
    }),
  });

  const response = await handler(request({
    action: "create",
    bookingId: BOOKING_ID,
    category: "quality",
    description: "La reparación no quedó operativa.",
    stagingIds: [],
  }));

  assertEquals(response.status, 200);
  assertEquals(received, {
    action: "create",
    actorId: ACTOR_ID,
    bookingId: BOOKING_ID,
    category: "quality",
    description: "La reparación no quedó operativa.",
    stagingIds: [],
    idempotencyKey: "case-key-1",
  });
});

Deno.test("rejects client identity and hold fields before calling the command", async () => {
  let called = false;
  const handler = createSupportCaseHandler({
    ...deps(() => {
      called = true;
      return Promise.resolve(result);
    }),
  });

  const response = await handler(request({
    action: "create",
    bookingId: BOOKING_ID,
    category: "quality",
    description: "x",
    stagingIds: [],
    actorId: ACTOR_ID,
  }));

  assertEquals(response.status, 400);
  assertEquals(called, false);
});

Deno.test("requires authentication and maps authorization and idempotency failures", async () => {
  const unauthenticated = await createSupportCaseHandler({
    ...deps(),
    verifyActor: () => Promise.resolve(null),
  })(request({ action: "read_case", caseId: CASE_ID }));
  assertEquals(unauthenticated.status, 401);

  for (const [error, status] of [
    ["CASE_FORBIDDEN", 403],
    ["CASE_IDEMPOTENCY_MISMATCH", 409],
    ["STAGING_EXPIRED", 409],
  ] as const) {
    const response = await createSupportCaseHandler({
      ...deps(() => Promise.reject({ message: error })),
    })(request({ action: "create", bookingId: BOOKING_ID, category: "quality", description: "x", stagingIds: [] }));
    assertEquals(response.status, status);
    assert((await response.json()).ok === false);
  }
});

Deno.test("forwards staging and signed URL actions without accepting arbitrary paths", async () => {
  const received: SupportCaseCommandInput[] = [];
  const handler = createSupportCaseHandler({
    ...deps((input) => {
      received.push(input);
      return Promise.resolve({ action: input.action, stagingId: "73000000-0000-4000-8000-000000000001" });
    }),
  });

  const staging = await handler(request({ action: "request_staging", bookingId: BOOKING_ID, mime: "image/png", size: 100 }));
  assertEquals(staging.status, 200);
  const signed = await handler(request({ action: "signed_evidence_url", caseId: CASE_ID, attachmentId: "73000000-0000-4000-8000-000000000001" }));
  assertEquals(signed.status, 200);
  assertEquals(received.map(({ action }) => action), ["request_staging", "signed_evidence_url"]);
  assertEquals("path" in received[0], false);
});

Deno.test("normalizes real PostgreSQL rows without exposing private storage paths", () => {
  assertEquals(mapRpcResult("create", {
    case_id: CASE_ID,
    status: "open",
    payout_hold: true,
  }), result);
  const read = mapRpcResult("read_case", {
    case_id: CASE_ID,
    booking_id: BOOKING_ID,
    category: "quality",
    description: "x",
    status: "open",
    payout_hold: true,
    created_at: "2032-01-01T00:00:00Z",
    messages: [{ message_id: "m1", author_id: ACTOR_ID, body: "x", created_at: "2032-01-01T00:00:00Z" }],
    attachments: [{ attachment_id: "a1", message_id: "m1", mime: "image/png", size: 10, created_at: "2032-01-01T00:00:00Z" }],
    events: [{ event_id: "e1", actor_id: ACTOR_ID, type: "support_case_opened", payload: {}, created_at: "2032-01-01T00:00:00Z" }],
  });
  assertEquals(read.case?.messages[0].messageId, "m1");
  assertEquals("path" in read, false);
});

Deno.test("normalizes a case list without exposing private fields", () => {
  assertEquals(mapRpcResult("list_cases", [{
    case_id: CASE_ID,
    booking_id: BOOKING_ID,
    category: "quality",
    description: "x",
    status: "open",
    created_at: "2032-01-01T00:00:00Z",
  }]), {
    action: "list_cases",
    cases: [{
      caseId: CASE_ID,
      bookingId: BOOKING_ID,
      category: "quality",
      description: "x",
      status: "open",
      createdAt: "2032-01-01T00:00:00Z",
    }],
  });
  assertEquals("attachments" in ((mapRpcResult("list_cases", []).cases?.[0]) ?? {}), false);
});

Deno.test("lists only through the verified actor and preserves pagination", async () => {
  let received: SupportCaseCommandInput | undefined;
  const handler = createSupportCaseHandler({
    ...deps((input) => {
      received = input;
      return Promise.resolve({ action: "list_cases", cases: [] });
    }),
  });
  const response = await handler(request({ action: "list_cases", limit: 20, offset: 40 }));
  assertEquals(response.status, 200);
  assertEquals(received, { action: "list_cases", actorId: ACTOR_ID, limit: 20, offset: 40, idempotencyKey: "case-key-1" });

  const invalid = await handler(request({ action: "list_cases", limit: 51, userId: ACTOR_ID }));
  assertEquals(invalid.status, 400);

  const unauthenticated = await createSupportCaseHandler({
    ...deps(),
    verifyActor: () => Promise.resolve(null),
  })(request({ action: "list_cases" }));
  assertEquals(unauthenticated.status, 401);
});

Deno.test("forwards list_cases to the authorized summary RPC", async () => {
  let rpcName = "";
  let params: Record<string, unknown> | undefined;
  const client = {
    rpc: (name: string, input: Record<string, unknown>) => {
      rpcName = name;
      params = input;
      return Promise.resolve({ data: [], error: null });
    },
    download: () => Promise.resolve({ data: null, error: null }),
    createSignedUploadUrl: () => Promise.resolve({ data: { signedUrl: "upload" }, error: null }),
    createSignedUrl: () => Promise.resolve({ data: { signedUrl: "read" }, error: null }),
  };
  assertEquals(await runSupportCaseCommand({ action: "list_cases", actorId: ACTOR_ID, limit: 10, offset: 5, idempotencyKey: "list-key" }, client), { action: "list_cases", cases: [] });
  assertEquals(rpcName, "list_support_cases");
  assertEquals(params, { p_actor_id: ACTOR_ID, p_limit: 10, p_offset: 5 });
});

Deno.test("endpoint command resolves consumed staging through idempotency", async () => {
  const calls: string[] = [];
  const raw = { case_id: CASE_ID, status: "open", payout_hold: true };
  const fakeClient = {
    rpc: (name: string, params: Record<string, unknown>) => {
      calls.push(`${name}:${params.p_idempotency_key ?? ""}`);
      if (name === "get_case_evidence_staging") {
        return Promise.resolve(calls.length === 1
          ? { data: [{ path: "staging/path", mime: "image/png" }], error: null }
          : { data: null, error: new Error("STAGING_INVALID") });
      }
      if (params.p_idempotency_key === "same-key" && params.p_description === "changed") return Promise.resolve({ data: null, error: new Error("CASE_IDEMPOTENCY_MISMATCH") });
      if (params.p_idempotency_key === "same-key") return Promise.resolve({ data: raw, error: null });
      return Promise.resolve({ data: null, error: new Error("STAGING_INVALID") });
    },
    download: () => Promise.resolve({ data: new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])]), error: null }),
    createSignedUploadUrl: (_path: string, options: { upsert: boolean }) => {
      assertEquals(options, { upsert: false });
      return Promise.resolve({ data: { signedUrl: "upload" }, error: null });
    },
    createSignedUrl: () => Promise.resolve({ data: { signedUrl: "read" }, error: null }),
  };
  const input = { action: "create" as const, actorId: ACTOR_ID, bookingId: BOOKING_ID, category: "quality", description: "x", stagingIds: [CASE_ID], idempotencyKey: "same-key" };
  assertEquals(await runSupportCaseCommand(input, fakeClient), { action: "create", caseId: CASE_ID, status: "open", payoutHold: true });
  assertEquals(await runSupportCaseCommand(input, fakeClient), { action: "create", caseId: CASE_ID, status: "open", payoutHold: true });
  await assertRejects(() => runSupportCaseCommand({ ...input, description: "changed" }, fakeClient), Error, "CASE_IDEMPOTENCY_MISMATCH");
  await assertRejects(() => runSupportCaseCommand({ ...input, idempotencyKey: "different-key" }, fakeClient), Error, "STAGING_INVALID");
  assertEquals(calls.filter((call) => call.startsWith("create_support_case")).length, 4);
});

Deno.test("a timeout retry returns the committed case without creating a second one", async () => {
  let stagingAvailable = true;
  let committed = 0;
  let firstRpc = true;
  const fakeClient = {
    rpc: (name: string) => {
      if (name === "get_case_evidence_staging") {
        return Promise.resolve(stagingAvailable
          ? { data: [{ path: "staging/path", mime: "image/png" }], error: null }
          : { data: null, error: new Error("STAGING_INVALID") });
      }
      if (firstRpc) {
        firstRpc = false;
        stagingAvailable = false;
        committed += 1;
        return Promise.resolve({ data: null, error: new Error("network timeout") });
      }
      return Promise.resolve({ data: { case_id: CASE_ID, status: "open", payout_hold: true }, error: null });
    },
    download: () => Promise.resolve({ data: new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])]), error: null }),
    createSignedUploadUrl: () => Promise.resolve({ data: { signedUrl: "upload" }, error: null }),
    createSignedUrl: () => Promise.resolve({ data: { signedUrl: "read" }, error: null }),
  };
  const input = { action: "create" as const, actorId: ACTOR_ID, bookingId: BOOKING_ID, category: "quality", description: "x", stagingIds: [CASE_ID], idempotencyKey: "timeout-key" };
  await assertRejects(() => runSupportCaseCommand(input, fakeClient), Error, "network timeout");
  assertEquals(await runSupportCaseCommand(input, fakeClient), { action: "create", caseId: CASE_ID, status: "open", payoutHold: true });
  assertEquals(committed, 1);
});

Deno.test("does not sign a URL when an idempotent staging request is expired", async () => {
  let signed = false;
  const fakeClient = {
    rpc: () => Promise.resolve({ data: null, error: new Error("STAGING_EXPIRED") }),
    download: () => Promise.resolve({ data: null, error: null }),
    createSignedUploadUrl: () => {
      signed = true;
      return Promise.resolve({ data: { signedUrl: "must-not-exist" }, error: null });
    },
    createSignedUrl: () => Promise.resolve({ data: { signedUrl: "read" }, error: null }),
  };
  await assertRejects(() => runSupportCaseCommand({
    action: "request_staging",
    actorId: ACTOR_ID,
    bookingId: BOOKING_ID,
    mime: "image/png",
    size: 100,
    idempotencyKey: "expired-key",
  }, fakeClient), Error, "STAGING_EXPIRED");
  assertEquals(signed, false);
});

Deno.test("checks evidence magic bytes instead of trusting the declared MIME", () => {
  assertEquals(hasValidEvidenceMagic(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png"), true);
  assertEquals(hasValidEvidenceMagic(new TextEncoder().encode("not a png"), "image/png"), false);
  assertEquals(hasValidEvidenceMagic(new TextEncoder().encode("%PDF-1.7"), "application/pdf"), true);
});
