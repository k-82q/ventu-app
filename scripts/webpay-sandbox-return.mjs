// Decide qué hacer con el GET que webpay-return redirige al listener local del sandbox.
// Nunca devuelve el token: el llamador solo necesita saber si hace commit.
const IGNORE = { action: "ignore" };

export function decideReturn(rawUrl, expectedToken) {
  if (typeof rawUrl !== "string" || !expectedToken) return IGNORE;
  let url;
  try {
    url = new URL(rawUrl, "http://127.0.0.1");
  } catch {
    return IGNORE;
  }
  if (url.pathname !== "/retorno") return IGNORE;
  const outcome = url.searchParams.get("outcome");
  const token = url.searchParams.get("token");
  if (outcome === "ok") return token === expectedToken ? { action: "commit" } : IGNORE;
  if (outcome === "aborted") return token === null || token === expectedToken ? { action: "report", outcome } : IGNORE;
  return IGNORE;
}
