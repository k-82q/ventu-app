import { assertEquals } from "jsr:@std/assert@1";
import { createWebpayReturnHandler } from "../webpay-return/index.ts";

const APP_RETURN_URL = "ventuapp://pago/retorno";

// WEBPAY_APP_RETURN_URL se lee dentro del handler en el momento de la
// request, no al crearlo — así que se fija una sola vez a nivel de módulo
// (salvo en el test que ejercita su ausencia, que la restaura al terminar).
Deno.env.set("WEBPAY_APP_RETURN_URL", APP_RETURN_URL);

function postForm(body: Record<string, string>): Request {
  return new Request("https://example.test/webpay-return", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString(),
  });
}

Deno.test("a normal completion forwards token_ws as the deep link token", async () => {
  const handler = createWebpayReturnHandler();
  const response = await handler(postForm({ token_ws: "abc123" }));
  assertEquals(response.status, 302);
  const location = new URL(response.headers.get("Location")!);
  assertEquals(location.protocol, "ventuapp:");
  assertEquals(location.searchParams.get("token"), "abc123");
  assertEquals(location.searchParams.get("outcome"), "ok");
});

Deno.test("a user-aborted transaction forwards TBK_TOKEN with outcome aborted", async () => {
  const handler = createWebpayReturnHandler();
  const response = await handler(postForm({ TBK_TOKEN: "xyz789", TBK_ORDEN_COMPRA: "VNT-1" }));
  const location = new URL(response.headers.get("Location")!);
  assertEquals(location.searchParams.get("token"), "xyz789");
  assertEquals(location.searchParams.get("outcome"), "aborted");
});

Deno.test("a timeout before any token exists still redirects, without a token", async () => {
  const handler = createWebpayReturnHandler();
  const response = await handler(new Request("https://example.test/webpay-return", { method: "GET" }));
  assertEquals(response.status, 302);
  const location = new URL(response.headers.get("Location")!);
  assertEquals(location.searchParams.has("token"), false);
  assertEquals(location.searchParams.get("outcome"), "aborted");
});

Deno.test("never commits the payment itself — the body carries only the raw token", async () => {
  const handler = createWebpayReturnHandler();
  const response = await handler(postForm({ token_ws: "abc123" }));
  const body = await response.text();
  assertEquals(body, "");
});

Deno.test("rejects methods other than GET/POST", async () => {
  const handler = createWebpayReturnHandler();
  const response = await handler(new Request("https://example.test/webpay-return", { method: "PUT" }));
  assertEquals(response.status, 405);
});

Deno.test("throws a clear error when the app return URL is not configured", async () => {
  const previous = Deno.env.get("WEBPAY_APP_RETURN_URL");
  Deno.env.delete("WEBPAY_APP_RETURN_URL");
  try {
    const handler = createWebpayReturnHandler();
    let threw = false;
    try {
      await handler(postForm({ token_ws: "abc123" }));
    } catch (error) {
      threw = error instanceof Error && error.message === "MISSING_ENV_WEBPAY_APP_RETURN_URL";
    }
    assertEquals(threw, true);
  } finally {
    if (previous !== undefined) Deno.env.set("WEBPAY_APP_RETURN_URL", previous);
  }
});
