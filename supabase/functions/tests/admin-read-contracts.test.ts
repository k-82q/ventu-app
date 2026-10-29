import { assertEquals, assertFalse, assertThrows } from "jsr:@std/assert@1";
import { createAdminPaymentsHandler, mapPayment, parseQuery } from "../admin-payments/index.ts";
import { createAdminPaymentAuditHandler, mapRefund, mapResolution } from "../admin-payment-audit/index.ts";
import { createAdminCaseEvidenceHandler } from "../admin-case-evidence/index.ts";
import { createAdminCaseReadHandler, parseDetailQuery, parseQuery as parseCaseQuery } from "../admin-case-read/index.ts";

const ACTOR_ID = "41000000-0000-4000-8000-000000000004";
const PAYMENT_ID = "51000000-0000-4000-8000-000000000005";
const CASE_ID = "63000000-0000-4000-8000-000000000006";

function request(body: unknown, authorization = "Bearer token") {
  return new Request("http://localhost/admin-read", { method: "POST", headers: { Authorization: authorization, "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

Deno.test("admin payment reads fail closed for unauthenticated and non-admin actors", async () => {
  const base = { read: () => Promise.resolve({ items: [], page: 1, pageSize: 50, total: 0 }) };
  const unauthenticated = createAdminPaymentsHandler({ ...base, verifyJwt: () => Promise.resolve(null), isAdmin: () => Promise.resolve(true) });
  const forbidden = createAdminPaymentsHandler({ ...base, verifyJwt: () => Promise.resolve({ sub: ACTOR_ID }), isAdmin: () => Promise.resolve(false) });
  assertEquals((await unauthenticated(request({}))).status, 401);
  assertEquals((await forbidden(request({}))).status, 403);
});

Deno.test("admin payment reads apply real filters and bounded pagination", async () => {
  let received;
  const handler = createAdminPaymentsHandler({
    verifyJwt: () => Promise.resolve({ sub: ACTOR_ID }),
    isAdmin: () => Promise.resolve(true),
    read: (query) => { received = query; return Promise.resolve({ items: [], page: query.page, pageSize: query.pageSize, total: 0 }); },
  });
  const response = await handler(request({ filter: "retained", page: 2, pageSize: 25 }));
  assertEquals(response.status, 200);
  assertEquals(received, { filter: "retained", page: 2, pageSize: 25 });
  assertEquals((await handler(new Request("http://localhost/admin-read", { method: "POST", headers: { Authorization: "Bearer token" }, body: "{" }))).status, 400);
  assertThrows(() => parseQuery({ filter: "retained", page: 1, pageSize: 51 }), Error, "Filtro o paginación inválidos.");
});

Deno.test("payment DTO never includes PSP raw data or private references", () => {
  const result = mapPayment({ id: PAYMENT_ID, booking_id: "booking", status: "failed", gross_amount: 12000, authorized_at: null, captured_at: null, released_at: null, refunded_at: null, disputed_at: null, created_at: "2026-10-28T00:00:00Z", raw: { token: "private" }, psp_reference: "private" });
  assertEquals(result, { id: PAYMENT_ID, bookingId: "booking", status: "failed", grossAmountClp: 12000, authorizedAt: null, capturedAt: null, releasedAt: null, refundedAt: null, disputedAt: null, createdAt: "2026-10-28T00:00:00Z" });
  assertFalse("raw" in result);
  assertFalse("pspReference" in result);
});

Deno.test("audit DTOs expose reasons and statuses but never PSP responses", () => {
  assertEquals(mapRefund({ id: "refund", payment_id: PAYMENT_ID, amount_clp: 5000, reason: "Caso", status: "pending", created_at: "2026-10-28T00:00:00Z", psp_response: { token: "private" } }), { id: "refund", kind: "payment_refund", paymentId: PAYMENT_ID, caseId: null, resolutionId: null, fromStatus: null, toStatus: null, status: "pending", amountClp: 5000, reason: "Caso", externalEventId: null, eventType: null, createdAt: "2026-10-28T00:00:00Z" });
  assertEquals(mapResolution({ id: "resolution", case_id: CASE_ID, expected_case_status: "resolved", financial_status: "succeeded", reason: "Revisado", resolution_code: "full_refund", created_at: "2026-10-28T00:00:00Z", payload: { otp: "private" } }), { id: "resolution", kind: "case_resolution", paymentId: null, caseId: CASE_ID, resolutionId: "resolution", fromStatus: null, toStatus: "resolved", status: "succeeded", amountClp: null, reason: "Revisado", externalEventId: null, eventType: "full_refund", createdAt: "2026-10-28T00:00:00Z" });
});

Deno.test("audit and evidence reads require an admin before touching data", async () => {
  const audit = createAdminPaymentAuditHandler({ verifyJwt: () => Promise.resolve({ sub: ACTOR_ID }), isAdmin: () => Promise.resolve(false), read: () => Promise.reject(new Error("must not read")) });
  const evidence = createAdminCaseEvidenceHandler({ verifyJwt: () => Promise.resolve({ sub: ACTOR_ID }), isAdmin: () => Promise.resolve(false), sign: () => Promise.reject(new Error("must not sign")) });
  assertEquals((await audit(request({ paymentId: PAYMENT_ID }))).status, 403);
  assertEquals((await evidence(request({ caseId: CASE_ID, attachmentId: PAYMENT_ID }))).status, 403);
});

Deno.test("authorized evidence access returns only a short-lived signed URL", async () => {
  let received;
  const handler = createAdminCaseEvidenceHandler({
    verifyJwt: () => Promise.resolve({ sub: ACTOR_ID }),
    isAdmin: () => Promise.resolve(true),
    sign: (query, actorId) => { received = { query, actorId }; return Promise.resolve({ url: "https://signed.example/evidence", expiresIn: 300 }); },
  });
  const response = await handler(request({ caseId: CASE_ID, attachmentId: PAYMENT_ID }));
  assertEquals(response.status, 200);
  assertEquals(received, { query: { caseId: CASE_ID, attachmentId: PAYMENT_ID }, actorId: ACTOR_ID });
  assertEquals((await response.json()).data, { url: "https://signed.example/evidence", expiresIn: 300 });
});

Deno.test("admin case reads reject unauthenticated and non-admin actors before reading", async () => {
  const base = { readPage: () => Promise.reject(new Error("must not read")), readDetail: () => Promise.reject(new Error("must not read")) };
  const unauthenticated = createAdminCaseReadHandler({ ...base, verifyJwt: () => Promise.resolve(null), isAdmin: () => Promise.resolve(true) });
  const forbidden = createAdminCaseReadHandler({ ...base, verifyJwt: () => Promise.resolve({ sub: ACTOR_ID }), isAdmin: () => Promise.resolve(false) });
  assertEquals((await unauthenticated(request({ status: "all" }))).status, 401);
  assertEquals((await forbidden(request({ caseId: CASE_ID }))).status, 403);
});

Deno.test("admin case reads preserve real status filters, bounded pagination and authorized detail fields", async () => {
  let pageQuery;
  let detailCaseId;
  let checkedUserId;
  const handler = createAdminCaseReadHandler({
    verifyJwt: () => Promise.resolve({ sub: ACTOR_ID }),
    isAdmin: (userId) => { checkedUserId = userId; return Promise.resolve(true); },
    readPage: (query) => { pageQuery = query; return Promise.resolve({ items: [], page: query.page, pageSize: query.pageSize, total: 0 }); },
    readDetail: (caseId) => { detailCaseId = caseId; return Promise.resolve({ item: { id: CASE_ID, bookingId: "booking", openedBy: ACTOR_ID, status: "under_review", subject: "Caso", createdAt: "2026-10-28T00:00:00Z" }, messages: [{ id: "message", authorId: ACTOR_ID, body: "Revisar", createdAt: "2026-10-28T00:00:00Z" }], attachments: [{ id: "attachment", messageId: "message", mime: "application/pdf", size: 10, createdAt: "2026-10-28T00:00:00Z" }] }); },
  });
  const pageResponse = await handler(request({ status: "under_review", page: 2, pageSize: 25 }));
  assertEquals(pageResponse.status, 200);
  assertEquals(checkedUserId, ACTOR_ID);
  assertEquals(pageQuery, { status: "under_review", page: 2, pageSize: 25 });
  assertEquals((await pageResponse.json()).data, { items: [], page: 2, pageSize: 25, total: 0 });
  const detailResponse = await handler(request({ caseId: CASE_ID }));
  assertEquals(detailResponse.status, 200);
  assertEquals(detailCaseId, CASE_ID);
  assertEquals((await detailResponse.json()).data, {
    item: { id: CASE_ID, bookingId: "booking", openedBy: ACTOR_ID, status: "under_review", subject: "Caso", createdAt: "2026-10-28T00:00:00Z" },
    messages: [{ id: "message", authorId: ACTOR_ID, body: "Revisar", createdAt: "2026-10-28T00:00:00Z" }],
    attachments: [{ id: "attachment", messageId: "message", mime: "application/pdf", size: 10, createdAt: "2026-10-28T00:00:00Z" }],
  });
  assertEquals(parseDetailQuery({ caseId: CASE_ID }), CASE_ID);
  assertThrows(() => parseCaseQuery({ status: "in_review" }), Error, "Filtro o paginación inválidos.");
  assertThrows(() => parseCaseQuery({ status: "all", page: 1, pageSize: 51 }), Error, "Filtro o paginación inválidos.");
});
