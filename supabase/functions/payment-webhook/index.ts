// OBS-58/59/60: webhook de pago. Orden estricto: firma -> dedupe -> convergencia.
// No hay actor humano que verificar (es el PSP llamando a service_role), así que
// no hay JWT de cliente aquí, a diferencia de booking-transition.

import { verifyWebhookSignature } from "./signature.ts";
import { mapPspEvent, type MappedEvent } from "./event-mapping.ts";
import * as store from "./store.ts";
import {
  processWebhookEvent,
  type ProcessDependencies,
  type ProcessOutcome,
} from "./process-event.ts";

const DEFAULT_TOLERANCE_SECONDS = 300;
const corsHeaders = {
  "Access-Control-Allow-Headers": "x-webhook-signature, content-type",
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

function requiredEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`MISSING_ENV_${name}`);
  return value;
}

function toleranceSeconds(): number {
  const raw = Deno.env.get("PAYMENT_WEBHOOK_TOLERANCE_SECONDS");
  const parsed = raw ? Number.parseInt(raw, 10) : DEFAULT_TOLERANCE_SECONDS;
  return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_TOLERANCE_SECONDS;
}

type Dependencies = {
  verifySignature?: typeof verifyWebhookSignature;
  mapEvent?: typeof mapPspEvent;
  process?: typeof processWebhookEvent;
  store?: Partial<ProcessDependencies>;
};

// Los closures solo tocan `store.adminClient()` cuando de verdad se invocan, para
// que un test que reemplaza por completo `dependencies.store` nunca lo dispare
// (y así no requiera SUPABASE_URL/SERVICE_ROLE_KEY en el entorno de pruebas).
function defaultStoreDependencies(): ProcessDependencies {
  let cached: ReturnType<typeof store.adminClient> | null = null;
  const client = () => cached ?? (cached = store.adminClient());
  return {
    findEventByExternalId: (id) => store.findEventByExternalId(client(), id),
    findPaymentByReference: (ref) => store.findPaymentByReference(client(), ref),
    findPaymentById: (id) => store.findPaymentById(client(), id),
    insertPendingEvent: (event) => store.insertPendingEvent(client(), event),
    finalizeEvent: (id, params) => store.finalizeEvent(client(), id, params),
    applyStatusCas: (id, expected, next) => store.applyStatusCas(client(), id, expected, next),
    insertAuditEvent: (id, from, to, ext) => store.insertAuditEvent(client(), id, from, to, ext),
  };
}

export function createPaymentWebhookHandler(dependencies: Dependencies = {}) {
  const verify = dependencies.verifySignature ?? verifyWebhookSignature;
  const mapEvent = dependencies.mapEvent ?? mapPspEvent;
  const run = dependencies.process ?? processWebhookEvent;

  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    if (request.method !== "POST") return errorResponse(400, "INVALID_METHOD", "Método no permitido.");

    // El raw body se lee una sola vez y se usa tal cual para la firma: parsear a
    // JSON y reserializar cambiaría los bytes que el PSP firmó.
    const rawBody = await request.text();

    let secret: string;
    try {
      secret = requiredEnv("PAYMENT_WEBHOOK_SECRET");
    } catch {
      return errorResponse(500, "CONFIGURATION_ERROR", "El webhook no está configurado.");
    }

    const signatureCheck = await verify({
      rawBody,
      header: request.headers.get("X-Webhook-Signature"),
      secret,
      now: new Date(),
      toleranceSeconds: toleranceSeconds(),
    });
    if (!signatureCheck.ok) {
      const status = signatureCheck.reason === "TIMESTAMP_SKEW" ? 400 : 401;
      return errorResponse(status, signatureCheck.reason, "Firma inválida o ausente.");
    }

    let event: MappedEvent;
    try {
      event = await mapEvent(rawBody);
    } catch {
      return errorResponse(400, "INVALID_INPUT", "Payload inválido.");
    }

    const deps = { ...defaultStoreDependencies(), ...dependencies.store };
    const outcome: ProcessOutcome = await run(deps, event);
    return response({ ok: true, data: { result: outcome.result, status: outcome.status } }, outcome.httpStatus);
  };
}

if (import.meta.main) Deno.serve(createPaymentWebhookHandler());
