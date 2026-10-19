// OBS-56: puente entre el retorno de Transbank y el deep link de la app.
//
// Webpay Plus no redirige el navegador con un GET; hace un POST
// server-to-server al return_url configurado (token_ws normal, o
// TBK_TOKEN/sin nada cuando el usuario aborta o expira). Un scheme de
// deep link no puede recibir ese POST — solo el navegador del teléfono
// puede invocarlo. Esta función pública recibe el POST de Transbank y
// responde con un 302 al scheme de la app, que WebBrowser.openAuthSessionAsync
// sí puede interceptar.
//
// Esta función NUNCA confirma el pago: solo reenvía el token. El cliente
// debe llamar payment-checkout {action:"commit"} con su propio JWT para
// que el backend valide el resultado — ver el criterio de aceptación de
// OBS-56 ("el retorno por deep link se valida contra el backend antes de
// mostrar éxito").

export type ReturnOutcome = "ok" | "aborted";

function appReturnUrl(): string {
  const value = Deno.env.get("WEBPAY_APP_RETURN_URL")?.trim();
  if (!value) throw new Error("MISSING_ENV_WEBPAY_APP_RETURN_URL");
  return value;
}

async function extractToken(request: Request): Promise<{ token: string | null; outcome: ReturnOutcome }> {
  let params = new URL(request.url).searchParams;

  if (request.method === "POST") {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("urlencoded") || contentType.includes("multipart/form-data")) {
      const form = await request.formData().catch(() => null);
      if (form) {
        const merged = new URLSearchParams();
        for (const [key, value] of form.entries()) {
          if (typeof value === "string") merged.set(key, value);
        }
        params = merged;
      }
    } else {
      const text = await request.text().catch(() => "");
      if (text) params = new URLSearchParams(text);
    }
  }

  const tokenWs = params.get("token_ws");
  if (tokenWs) return { token: tokenWs, outcome: "ok" };

  const tbkToken = params.get("TBK_TOKEN");
  if (tbkToken) return { token: tbkToken, outcome: "aborted" };

  return { token: null, outcome: "aborted" };
}

export function createWebpayReturnHandler() {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "GET" && request.method !== "POST") {
      return new Response(null, { status: 405 });
    }

    const { token, outcome } = await extractToken(request);
    const redirect = new URL(appReturnUrl());
    redirect.searchParams.set("outcome", outcome);
    if (token) redirect.searchParams.set("token", token);

    return new Response(null, { status: 302, headers: { Location: redirect.toString() } });
  };
}

if (import.meta.main) Deno.serve(createWebpayReturnHandler());
