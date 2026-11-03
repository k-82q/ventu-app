/**
 * Decide qué hacer con el deep link de retorno de Webpay (webpay-return).
 * Función pura, sin imports, para poder probarla con node --test.
 */

export type CheckoutReturn = { kind: "commit"; token: string } | { kind: "incomplete" };
type ReturnParams = Record<string, string | string[] | undefined> | null | undefined;

// Solo outcome=ok (o ausente, webpay-return previo) con token_ws lleva a commit.
// outcome=aborted trae TBK_TOKEN o nada: confirmarlo nunca es válido.
export function checkoutReturn(params: ReturnParams): CheckoutReturn {
  const token = params?.token;
  const outcome = params?.outcome;
  if ((outcome !== undefined && outcome !== "ok") || typeof token !== "string" || !token) return { kind: "incomplete" };
  return { kind: "commit", token };
}
