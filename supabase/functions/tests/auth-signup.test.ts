import { assert, assertEquals } from "jsr:@std/assert@1";
import { createAuthSignupHandler, type Acceptance, type PublishedDocument, type SignedUp } from "../auth-signup/index.ts";

const EMAIL = "camila@example.test";
const PASSWORD = "DemoPass#2026x";
const FULL_NAME = "Camila Vergara";
const PUBLISHED: PublishedDocument[] = [
  { slug: "terms", version: "1.0", publicationOrder: 1 },
  { slug: "privacy", version: "1.0", publicationOrder: 2 },
];

function request(body: unknown) {
  return new Request("http://localhost/auth-signup", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function validBody(overrides: Record<string, unknown> = {}) {
  return { email: EMAIL, password: PASSWORD, fullName: FULL_NAME, acceptances: PUBLISHED, ...overrides };
}

function deps(overrides: {
  fetchPublishedDocuments?: () => Promise<PublishedDocument[]>;
  signUp?: () => Promise<SignedUp>;
  recordAcceptance?: (userId: string, acceptance: Acceptance) => Promise<void>;
} = {}) {
  return {
    fetchPublishedDocuments: overrides.fetchPublishedDocuments ?? (() => Promise.resolve(PUBLISHED)),
    signUp: overrides.signUp ?? (() => Promise.resolve({ userId: "u-1", session: null })),
    recordAcceptance: overrides.recordAcceptance ?? (() => Promise.resolve()),
  };
}

Deno.test("creates the account and records one acceptance per published document", async () => {
  const recorded: Array<{ userId: string; acceptance: Acceptance }> = [];
  const handler = createAuthSignupHandler(deps({
    recordAcceptance: (userId, acceptance) => {
      recorded.push({ userId, acceptance });
      return Promise.resolve();
    },
  }));

  const response = await handler(request(validBody()));
  const body = await response.json();

  assertEquals(response.status, 200);
  assertEquals(body, { ok: true, data: { session: null, needsEmailConfirmation: true } });
  assertEquals(recorded.length, 2);
  assert(recorded.every((r) => r.userId === "u-1"));
});

Deno.test("rejects when the accepted versions are stale (one changed)", async () => {
  const handler = createAuthSignupHandler(deps({
    fetchPublishedDocuments: () => Promise.resolve([{ slug: "terms", version: "2.0", publicationOrder: 3 }, { slug: "privacy", version: "1.0", publicationOrder: 2 }]),
  }));
  const response = await handler(request(validBody()));
  const body = await response.json();
  assertEquals(response.status, 409);
  assertEquals(body.error.code, "LEGAL_VERSION_STALE");
});

const TWO_TERMS_VERSIONS = () => Promise.resolve([
  { slug: "terms", version: "1.0", publicationOrder: 1 },
  { slug: "privacy", version: "1.0", publicationOrder: 2 },
  { slug: "terms", version: "2.0", publicationOrder: 3 },
]);

Deno.test("accepts the current version when a slug has two published versions", async () => {
  const handler = createAuthSignupHandler(deps({ fetchPublishedDocuments: TWO_TERMS_VERSIONS }));
  const acceptances = [{ slug: "terms", version: "2.0" }, { slug: "privacy", version: "1.0" }];
  const response = await handler(request(validBody({ acceptances })));
  assertEquals(response.status, 200);
});

Deno.test("rejects the superseded version when a slug has two published versions", async () => {
  const handler = createAuthSignupHandler(deps({ fetchPublishedDocuments: TWO_TERMS_VERSIONS }));
  const response = await handler(request(validBody()));
  assertEquals(response.status, 409);
});

Deno.test("rejects when a published document is missing from the acceptances (incomplete consent)", async () => {
  const handler = createAuthSignupHandler(deps({
    fetchPublishedDocuments: () => Promise.resolve([...PUBLISHED, { slug: "escrow", version: "1.0", publicationOrder: 3 }]),
  }));
  const response = await handler(request(validBody()));
  assertEquals(response.status, 409);
});

Deno.test("rejects when nothing is currently published", async () => {
  const handler = createAuthSignupHandler(deps({ fetchPublishedDocuments: () => Promise.resolve([]) }));
  const response = await handler(request(validBody()));
  assertEquals(response.status, 409);
});

Deno.test("never calls signUp when consent validation fails", async () => {
  let called = false;
  const handler = createAuthSignupHandler(deps({
    fetchPublishedDocuments: () => Promise.resolve([]),
    signUp: () => {
      called = true;
      return Promise.resolve({ userId: "u-1", session: null });
    },
  }));
  await handler(request(validBody()));
  assertEquals(called, false);
});

Deno.test("rejects client-supplied authority fields (user_id, document_hash, accepted_at, context)", async () => {
  const handler = createAuthSignupHandler(deps());
  for (const extra of [{ userId: "attacker" }, { document_hash: "x" }, { accepted_at: "now" }, { context: "x" }]) {
    const response = await handler(request(validBody(extra)));
    assertEquals(response.status, 400);
  }
});

Deno.test("rejects a weak password before touching anything else", async () => {
  const handler = createAuthSignupHandler(deps());
  const response = await handler(request(validBody({ password: "123" })));
  assertEquals(response.status, 400);
  const body = await response.json();
  assertEquals(body.error.code, "INVALID_INPUT");
});

Deno.test("rejects a malformed email", async () => {
  const handler = createAuthSignupHandler(deps());
  const response = await handler(request(validBody({ email: "not-an-email" })));
  assertEquals(response.status, 400);
});

Deno.test("does not leak whether the account already existed: no session is still a 200", async () => {
  const handler = createAuthSignupHandler(deps({
    signUp: () => Promise.resolve({ userId: "u-2", session: null }),
  }));
  const response = await handler(request(validBody()));
  assertEquals(response.status, 200);
});

Deno.test("the account exists but consent could not be recorded: surfaces a distinct error, not a silent success", async () => {
  const handler = createAuthSignupHandler(deps({
    recordAcceptance: () => Promise.reject(new Error("LEGAL_VERSION_STALE")),
  }));
  const response = await handler(request(validBody()));
  const body = await response.json();
  assertEquals(response.status, 500);
  assertEquals(body.error.code, "CONSENT_NOT_RECORDED");
});

Deno.test("skips consent recording when signUp returns no user id (should not happen, but never crashes)", async () => {
  const handler = createAuthSignupHandler(deps({
    signUp: () => Promise.resolve({ userId: null, session: null }),
  }));
  const response = await handler(request(validBody()));
  assertEquals(response.status, 200);
});

Deno.test("rejects methods other than POST/OPTIONS", async () => {
  const handler = createAuthSignupHandler(deps());
  const response = await handler(new Request("http://localhost/auth-signup", { method: "GET" }));
  assertEquals(response.status, 400);
});
