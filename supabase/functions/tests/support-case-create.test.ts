import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  createSupportCaseHandler,
  hasValidEvidenceMagic,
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
      return Promise.resolve({ action: input.action, stagingId: "73000000-0000-4000-8000-000000000001", path: "" });
    }),
  });

  const staging = await handler(request({ action: "request_staging", bookingId: BOOKING_ID, mime: "image/png", size: 100 }));
  assertEquals(staging.status, 200);
  const signed = await handler(request({ action: "signed_evidence_url", caseId: CASE_ID, attachmentId: "73000000-0000-4000-8000-000000000001" }));
  assertEquals(signed.status, 200);
  assertEquals(received.map(({ action }) => action), ["request_staging", "signed_evidence_url"]);
  assertEquals("path" in received[0], false);
});

Deno.test("checks evidence magic bytes instead of trusting the declared MIME", () => {
  assertEquals(hasValidEvidenceMagic(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png"), true);
  assertEquals(hasValidEvidenceMagic(new TextEncoder().encode("not a png"), "image/png"), false);
  assertEquals(hasValidEvidenceMagic(new TextEncoder().encode("%PDF-1.7"), "application/pdf"), true);
});
