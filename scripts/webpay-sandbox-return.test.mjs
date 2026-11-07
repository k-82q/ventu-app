import assert from "node:assert/strict";
import { test } from "node:test";
import { decideReturn } from "./webpay-sandbox-return.mjs";

const TOKEN = "01ab-token-esperado";
const IGNORE = { action: "ignore" };
const ABORTED = { action: "report", outcome: "aborted" };

test("outcome=ok con el token esperado → commit", () => {
  assert.deepEqual(decideReturn(`/retorno?outcome=ok&token=${TOKEN}`, TOKEN), { action: "commit" });
});

test("outcome=ok con otro token → se ignora", () => {
  assert.deepEqual(decideReturn("/retorno?outcome=ok&token=otro", TOKEN), IGNORE);
});

test("outcome=ok sin token → se ignora", () => {
  assert.deepEqual(decideReturn("/retorno?outcome=ok", TOKEN), IGNORE);
});

test("outcome=aborted con el token esperado (TBK_TOKEN) → informa, nunca commit", () => {
  assert.deepEqual(decideReturn(`/retorno?outcome=aborted&token=${TOKEN}`, TOKEN), ABORTED);
});

test("outcome=aborted sin token (expiró) → informa, nunca commit", () => {
  assert.deepEqual(decideReturn("/retorno?outcome=aborted", TOKEN), ABORTED);
});

test("outcome=aborted con otro token → se ignora", () => {
  assert.deepEqual(decideReturn("/retorno?outcome=aborted&token=otro", TOKEN), IGNORE);
});

test("ruta distinta de /retorno → se ignora", () => {
  assert.deepEqual(decideReturn(`/favicon.ico?outcome=ok&token=${TOKEN}`, TOKEN), IGNORE);
});

test("outcome desconocido o ausente → se ignora", () => {
  assert.deepEqual(decideReturn(`/retorno?outcome=raro&token=${TOKEN}`, TOKEN), IGNORE);
  assert.deepEqual(decideReturn(`/retorno?token=${TOKEN}`, TOKEN), IGNORE);
});

test("URL mal formada o ausente → se ignora", () => {
  assert.deepEqual(decideReturn("//[::1", TOKEN), IGNORE);
  assert.deepEqual(decideReturn(undefined, TOKEN), IGNORE);
});

test("sin token esperado en el estado → nunca commit", () => {
  assert.deepEqual(decideReturn("/retorno?outcome=ok&token=", ""), IGNORE);
  assert.deepEqual(decideReturn("/retorno?outcome=ok&token=x", undefined), IGNORE);
});

test("la decisión nunca contiene el token", () => {
  for (const outcome of ["ok", "aborted"]) {
    assert.ok(!JSON.stringify(decideReturn(`/retorno?outcome=${outcome}&token=${TOKEN}`, TOKEN)).includes(TOKEN));
  }
});
