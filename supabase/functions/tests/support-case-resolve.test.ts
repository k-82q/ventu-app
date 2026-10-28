import { assertEquals } from "jsr:@std/assert@1";
import {
  createSupportCaseResolveHandler,
  type SupportCaseResolveInput,
  type SupportCaseResolveResult,
} from "../support-case-resolve/index.ts";

const ACTOR_ID = "41000000-0000-4000-8000-000000000004";
const CASE_ID = "63000000-0000-4000-8000-000000000001";

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/support-case-resolve", {
    method: "POST",
    headers: { Authorization: "Bearer token", "Idempotency-Key": "resolve-key-1", ...headers },
    body: JSON.stringify(body),
  });
}

function result(input: SupportCaseResolveInput): SupportCaseResolveResult {
  return {
    caseId: input.caseId,
    status: input.resolutionCode === "no_action" ? "resolved" : "under_review",
    resolutionId: "74000000-0000-4000-8000-000000000001",
    financialOperationId: input.resolutionCode === "full_refund" ? "75000000-0000-4000-8000-000000000001" : null,
    financialStatus: input.resolutionCode === "full_refund" ? "pending" : null,
  };
}

function dependencies(command = (input: SupportCaseResolveInput) => Promise.resolve(result(input))) {
  return { verifyActor: () => Promise.resolve(ACTOR_ID), command };
}

Deno.test("requires a non-empty reason and never trusts a client actor", async () => {
  let called = false;
  const handler = createSupportCaseResolveHandler(dependencies(() => {
    called = true;
    return Promise.resolve(result({ caseId: CASE_ID, resolutionCode: "no_action", reason: "ok", expectedCaseStatus: "resolved", actorId: ACTOR_ID, idempotencyKey: "x" }));
  }));

  const response = await handler(request({ caseId: CASE_ID, resolutionCode: "no_action", reason: "  ", expectedCaseStatus: "resolved", actorId: "attacker" }));
  assertEquals(response.status, 400);
  assertEquals(called, false);
});

Deno.test("forwards the verified admin actor and idempotency key", async () => {
  let received: SupportCaseResolveInput | undefined;
  const handler = createSupportCaseResolveHandler(dependencies((input) => {
    received = input;
    return Promise.resolve(result(input));
  }));

  const response = await handler(request({ caseId: CASE_ID, resolutionCode: "no_action", reason: "Investigación concluida", expectedCaseStatus: "resolved" }));
  assertEquals(response.status, 200);
  assertEquals(received, {
    caseId: CASE_ID,
    resolutionCode: "no_action",
    reason: "Investigación concluida",
    expectedCaseStatus: "resolved",
    actorId: ACTOR_ID,
    idempotencyKey: "resolve-key-1",
  });
});

Deno.test("keeps financial work open and maps pending, forbidden and idempotency outcomes", async () => {
  const handler = createSupportCaseResolveHandler(dependencies((input) => Promise.resolve(result(input))));
  const pending = await handler(request({ caseId: CASE_ID, resolutionCode: "full_refund", reason: "Compensación aprobada", expectedCaseStatus: "closed" }));
  assertEquals(pending.status, 202);
  assertEquals((await pending.json()).data.financialStatus, "pending");

  for (const [error, status] of [["CASE_FORBIDDEN", 403], ["CASE_IDEMPOTENCY_MISMATCH", 409], ["CASE_FINANCIAL_PENDING", 409], ["CASE_FINANCIAL_FAILED", 409], ["CASE_ACTION_NOT_IMPLEMENTED", 409]] as const) {
    const response = await createSupportCaseResolveHandler(dependencies(() => Promise.reject({ message: error })))(request({
      caseId: CASE_ID, resolutionCode: "no_action", reason: "Motivo", expectedCaseStatus: "resolved",
    }));
    assertEquals(response.status, status);
  }
});
