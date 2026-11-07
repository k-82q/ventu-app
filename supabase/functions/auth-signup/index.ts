// OBS-96: alta con consentimiento legal versionado registrado server-side.
// El cliente nunca envía user_id, hash ni accepted_at — el backend deriva
// todo eso del usuario recién creado y de legal_documents. Reutiliza el
// contrato legal existente (legal_documents/legal_acceptances, OBS-48) y la
// RPC service-role de OBS-96 (record_legal_acceptance_for_signup) en vez de
// crear otro sistema de consentimiento.

import { createClient } from "npm:@supabase/supabase-js@2.117.2";

export type Acceptance = { slug: string; version: string };
export type SignupInput = {
  email: string;
  password: string;
  fullName: string;
  acceptances: Acceptance[];
};
export type SignedUp = { userId: string | null; session: unknown };
export type PublishedDocument = Acceptance & { publicationOrder: number };

type Dependencies = {
  fetchPublishedDocuments?: () => Promise<PublishedDocument[]>;
  signUp?: (input: { email: string; password: string; fullName: string }) => Promise<SignedUp>;
  recordAcceptance?: (userId: string, acceptance: Acceptance) => Promise<void>;
};

const FORBIDDEN_FIELDS = [
  "userId", "user_id", "id", "documentHash", "document_hash", "acceptedAt", "accepted_at", "context",
];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6;
const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
};

function response(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}
function errorResponse(status: number, code: string, message: string): Response {
  return response({ ok: false, error: { code, message } }, status);
}

function parseAcceptances(value: unknown): Acceptance[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error("INVALID_INPUT");
  return value.map((item) => {
    if (!item || typeof item !== "object") throw new Error("INVALID_INPUT");
    const { slug, version } = item as Record<string, unknown>;
    if (typeof slug !== "string" || !slug || typeof version !== "string" || !version) {
      throw new Error("INVALID_INPUT");
    }
    return { slug, version };
  });
}

function parseInput(body: unknown): SignupInput {
  if (!body || typeof body !== "object") throw new Error("INVALID_INPUT");
  const input = body as Record<string, unknown>;
  if (FORBIDDEN_FIELDS.some((field) => field in input)) throw new Error("INVALID_INPUT");
  if (typeof input.email !== "string" || !EMAIL.test(input.email.trim())) throw new Error("INVALID_INPUT");
  if (typeof input.password !== "string" || input.password.length < MIN_PASSWORD) throw new Error("INVALID_INPUT");
  if (typeof input.fullName !== "string" || !input.fullName.trim()) throw new Error("INVALID_INPUT");
  return {
    email: input.email.trim(),
    password: input.password,
    fullName: input.fullName.trim(),
    acceptances: parseAcceptances(input.acceptances),
  };
}

function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
}

async function fetchPublishedDocuments(): Promise<PublishedDocument[]> {
  const { data, error } = await adminClient()
    .from("legal_documents")
    .select("slug, version, publication_order")
    .eq("status", "published");
  if (error) throw error;
  return (data ?? []).map((row) => ({
    slug: row.slug as string, version: row.version as string, publicationOrder: row.publication_order as number,
  }));
}

/** El cliente debe aceptar exactamente los documentos publicados vigentes — ni de más ni de menos.
 *  Vigente = la versión publicada con mayor publication_order de cada slug. */
function acceptancesMatchPublished(accepted: Acceptance[], published: PublishedDocument[]): boolean {
  const current = new Map<string, PublishedDocument>();
  for (const doc of published) {
    if (doc.publicationOrder > (current.get(doc.slug)?.publicationOrder ?? -Infinity)) current.set(doc.slug, doc);
  }
  if (accepted.length !== current.size) return false;
  const bySlug = new Map(accepted.map((a) => [a.slug, a.version]));
  return [...current.values()].every((doc) => bySlug.get(doc.slug) === doc.version);
}

async function signUp(input: { email: string; password: string; fullName: string }): Promise<SignedUp> {
  const { data, error } = await adminClient().auth.signUp({
    email: input.email,
    password: input.password,
    options: { data: { full_name: input.fullName } },
  });
  if (error) throw error;
  return { userId: data.user?.id ?? null, session: data.session };
}

async function recordAcceptance(userId: string, acceptance: Acceptance): Promise<void> {
  const { error } = await adminClient().rpc("record_legal_acceptance_for_signup", {
    p_user_id: userId,
    p_document_slug: acceptance.slug,
    p_version: acceptance.version,
    p_context: "signup",
  });
  if (error) throw error;
}

function mapAuthError(error: unknown): { status: number; code: string; message: string } {
  const message = error instanceof Error ? error.message : String(error);
  if (message.toLowerCase().includes("password")) {
    return { status: 400, code: "WEAK_PASSWORD", message: "La contraseña no cumple los requisitos." };
  }
  return { status: 400, code: "SIGNUP_FAILED", message: "No pudimos crear la cuenta. Intenta de nuevo." };
}

export function createAuthSignupHandler(dependencies: Dependencies = {}) {
  const fetchPublished = dependencies.fetchPublishedDocuments ?? fetchPublishedDocuments;
  const execute = dependencies.signUp ?? signUp;
  const record = dependencies.recordAcceptance ?? recordAcceptance;

  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    if (request.method !== "POST") return errorResponse(400, "INVALID_METHOD", "Método no permitido.");

    let input: SignupInput;
    try {
      input = parseInput(await request.json());
    } catch {
      return errorResponse(400, "INVALID_INPUT", "Revisa los datos ingresados.");
    }

    let published: PublishedDocument[];
    try {
      published = await fetchPublished();
    } catch {
      return errorResponse(500, "SIGNUP_FAILED", "No pudimos verificar los documentos legales.");
    }
    if (published.length === 0 || !acceptancesMatchPublished(input.acceptances, published)) {
      return errorResponse(409, "LEGAL_VERSION_STALE", "Los términos cambiaron. Vuelve a revisarlos antes de continuar.");
    }

    let signedUp: SignedUp;
    try {
      signedUp = await execute(input);
    } catch (error) {
      const mapped = mapAuthError(error);
      return errorResponse(mapped.status, mapped.code, mapped.message);
    }

    if (signedUp.userId) {
      try {
        for (const acceptance of input.acceptances) await record(signedUp.userId, acceptance);
      } catch {
        return errorResponse(500, "CONSENT_NOT_RECORDED", "La cuenta se creó, pero no pudimos registrar tu consentimiento. Contáctanos.");
      }
    }

    return response(
      { ok: true, data: { session: signedUp.session, needsEmailConfirmation: signedUp.session === null } },
      200,
    );
  };
}

if (import.meta.main) Deno.serve(createAuthSignupHandler());
