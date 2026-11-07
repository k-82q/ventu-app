// Prueba manual del circuito Webpay en STAGING (integración Transbank), fuera de la app.
// Uso: node scripts/webpay-sandbox.mjs <comando> <escenario> [arg]
//   book <X> <ISO>       cliente1 reserva el servicio …23 y proveedor2 la acepta (X = etiqueta: A, B, H…)
//   pay <X>              crea el checkout, abre el formulario Webpay y espera el retorno en
//                        http://127.0.0.1:8765/retorno (un uso, ~6 min); con outcome=ok hace commit
//   commit <X> | status <X>          vía payment-checkout (JWT de cliente1)
//   refund <X> <monto>   vía payment-refund (JWT del admin demo)
//   raw-commit <X>       PUT directo a Transbank (solo observación)
//   raw-refund <X> <monto>  POST directo a Transbank (solo observación)
// .env.local: EXPO_PUBLIC_SUPABASE_URL (debe ser staging), EXPO_PUBLIC_SUPABASE_ANON_KEY, DEMO_PASSWORD;
//   raw-* además WEBPAY_COMMERCE_CODE y WEBPAY_API_KEY. En staging, WEBPAY_APP_RETURN_URL debe
//   apuntar a http://localhost:8765/retorno. Estado en $TMPDIR/ventu-webpay-sandbox.json (o WEBPAY_SANDBOX_STATE).
// Nunca imprime tokens, JWT ni claves: solo códigos y estados.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { decideReturn } from "./webpay-sandbox-return.mjs";

process.loadEnvFile(".env.local");
const URL_BASE = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const ANON = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";
if (!URL_BASE.includes("<proyecto-ref>") || !ANON) throw new Error("Solo staging: revisa .env.local");
const PASSWORD = process.env.DEMO_PASSWORD ?? "";
if (!PASSWORD) throw new Error("Falta DEMO_PASSWORD en .env.local");

const SERVICE_ID = "d0000000-0000-4000-8000-000000000023";
const ADDRESS_ID = "d0000000-0000-4000-8000-000000000041";
const STATE = process.env.WEBPAY_SANDBOX_STATE ?? join(tmpdir(), "ventu-webpay-sandbox.json");
const load = () => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : {});
const save = (state) => writeFileSync(STATE, JSON.stringify(state), { mode: 0o600 });

async function login(user) {
  const res = await fetch(`${URL_BASE}/auth/v1/token?grant_type=password`, {
    method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email: `${user}@ejemplo.test`, password: PASSWORD }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`login ${user}: HTTP ${res.status}`);
  return body.access_token;
}

async function call(fn, jwt, payload) {
  const res = await fetch(`${URL_BASE}/functions/v1/${fn}`, {
    method: "POST", body: JSON.stringify(payload),
    headers: { apikey: ANON, Authorization: `Bearer ${jwt}`, "Content-Type": "application/json", "Idempotency-Key": randomUUID() },
  });
  return { http: res.status, body: await res.json().catch(() => null) };
}

function report(step, { http, body }) {
  const d = body?.data ?? body ?? {};
  const psp = d.pspResponse ?? {};
  console.log(JSON.stringify({ step, http, ok: body?.ok, error: body?.error?.code, status: d.status,
    psp_status: psp.status, response_code: psp.response_code, card_last4: psp.card_detail?.card_number,
    refund_status: d.refundStatus ?? d.refund?.status, amount: d.amountClp ?? psp.amount, balance: psp.balance }));
}

async function book(state, x, scheduledAt) {
  const created = await call("booking-create", await login("cliente1"), { serviceId: SERVICE_ID, scheduledAt, addressId: ADDRESS_ID, notes: `sandbox ${x}` });
  report(`book:${x}`, created);
  const bookingId = created.body?.data?.id ?? created.body?.id;
  if (!bookingId) return;
  state[x] = { bookingId };
  report(`accept:${x}`, await call("booking-transition", await login("proveedor2"), { bookingId, expectedStatus: "requested", to: "accepted" }));
}

async function pay(state, x) {
  const res = await call("payment-checkout", await login("cliente1"), { bookingId: state[x].bookingId });
  report(`create:${x}`, res);
  const order = res.body?.data?.pspOrder;
  if (!order) return;
  Object.assign(state[x], { paymentId: res.body.data.paymentId, token: order.token });
  // Webpay Plus exige POST de token_ws al formulario: página local que se autoenvía.
  const page = join(tmpdir(), `ventu-webpay-${x}.html`);
  writeFileSync(page, `<form method="post" action="${order.url}"><input type="hidden" name="token_ws" value="${order.token}"></form><script>document.forms[0].submit()</script>`, { mode: 0o600 });
  execFileSync("xdg-open", [page]);
  save(state);
  await awaitReturn(state, x);
}

// Recibe el 302 de webpay-return (WEBPAY_APP_RETURN_URL en staging). Solo 127.0.0.1, un uso.
function awaitReturn(state, x) {
  return new Promise((resolve) => {
    let done = false;
    const server = createServer(async (req, res) => {
      const decision = decideReturn(req.url, state[x].token);
      if (done || decision.action === "ignore") return void res.writeHead(404).end();
      done = true;
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end("<p>Listo, vuelve a la terminal.</p>");
      clearTimeout(timer);
      server.close();
      if (decision.action === "commit") {
        report(`commit:${x}`, await call("payment-checkout", await login("cliente1"), { action: "commit", paymentId: state[x].paymentId, token: state[x].token }));
      } else console.log(JSON.stringify({ step: `return:${x}`, outcome: decision.outcome }));
      resolve();
    });
    const timer = setTimeout(() => {
      done = true;
      server.close();
      console.log(JSON.stringify({ step: `return:${x}`, outcome: "timeout" }));
      resolve();
    }, 6 * 60 * 1000);
    server.listen(8765, "127.0.0.1");
  });
}

const [cmd, x, arg] = process.argv.slice(2);
const state = load();
if (cmd === "book") await book(state, x, arg);
else if (cmd === "pay") await pay(state, x);
else if (cmd === "commit" || cmd === "status") {
  report(`${cmd}:${x}`, await call("payment-checkout", await login("cliente1"), { action: cmd, paymentId: state[x].paymentId, token: state[x].token }));
} else if (cmd === "raw-commit") {
  // Solo para observar qué responde Transbank a un commit duplicado (rama B).
  const token = state[x].token;
  const res = await fetch(`https://webpay3gint.transbank.cl/rswebpaytransaction/api/webpay/v1.2/transactions/${encodeURIComponent(token)}`, {
    method: "PUT", body: "{}",
    headers: { "Content-Type": "application/json", "Tbk-Api-Key-Id": process.env.WEBPAY_COMMERCE_CODE ?? "", "Tbk-Api-Key-Secret": process.env.WEBPAY_API_KEY ?? "" },
  });
  const body = await res.json().catch(() => null);
  console.log(JSON.stringify({ step: `raw-commit:${x}`, http: res.status, error_message: body?.error_message?.replaceAll(token, "<token>"), psp_status: body?.status, response_code: body?.response_code }));
} else if (cmd === "raw-refund") {
  // Solo para observar qué responde Transbank a un reembolso directo (rama D).
  const started = performance.now();
  const res = await fetch(`https://webpay3gint.transbank.cl/rswebpaytransaction/api/webpay/v1.2/transactions/${encodeURIComponent(state[x].token)}/refunds`, {
    method: "POST", body: JSON.stringify({ amount: Number(arg) }),
    headers: { "Content-Type": "application/json", "Tbk-Api-Key-Id": process.env.WEBPAY_COMMERCE_CODE ?? "", "Tbk-Api-Key-Secret": process.env.WEBPAY_API_KEY ?? "" },
  });
  const body = await res.json().catch(() => null);
  const ms = Math.round(performance.now() - started);
  console.log(JSON.stringify({ step: `raw-refund:${x}:${arg}`, http: res.status, fields: Object.keys(body ?? {}), type: body?.type, balance: body?.balance, response_code: body?.response_code, ms }));
} else if (cmd === "refund") {
  report(`refund:${x}:${arg}`, await call("payment-refund", await login("admin"), { paymentId: state[x].paymentId, amountClp: Number(arg), reason: `sandbox ${x}` }));
} else throw new Error("comando desconocido");
save(state);
