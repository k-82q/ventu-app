import assert from "node:assert/strict";
import { test } from "node:test";
import { checkoutReturn } from "../src/features/booking/checkout-return.ts";

const INCOMPLETE = { kind: "incomplete" };

test("feliz: outcome=ok con token_ws reenviado → commit con ese token", () => {
  assert.deepEqual(checkoutReturn({ outcome: "ok", token: "tok-ok" }), { kind: "commit", token: "tok-ok" });
});

test("feliz (compatibilidad): token sin outcome (webpay-return previo) → commit", () => {
  assert.deepEqual(checkoutReturn({ token: "tok-legacy" }), { kind: "commit", token: "tok-legacy" });
});

test("bug: outcome=aborted con TBK_TOKEN → incompleto, nunca commit", () => {
  assert.deepEqual(checkoutReturn({ outcome: "aborted", token: "tbk-token" }), INCOMPLETE);
});

test("bug: outcome=aborted sin token (el usuario dejó expirar) → incompleto", () => {
  assert.deepEqual(checkoutReturn({ outcome: "aborted" }), INCOMPLETE);
});

test("borde: sin parámetros → incompleto", () => {
  assert.deepEqual(checkoutReturn(null), INCOMPLETE);
  assert.deepEqual(checkoutReturn({}), INCOMPLETE);
});

test("borde: outcome=ok con token vacío → incompleto, nunca commit vacío", () => {
  assert.deepEqual(checkoutReturn({ outcome: "ok", token: "" }), INCOMPLETE);
});

test("error: token duplicado en la query (array) → incompleto", () => {
  assert.deepEqual(checkoutReturn({ outcome: "ok", token: ["a", "b"] }), INCOMPLETE);
});

test("error: outcome desconocido con token → incompleto", () => {
  assert.deepEqual(checkoutReturn({ outcome: "weird", token: "tok" }), INCOMPLETE);
});
