import type { CandidatePayment, DivergenceKind, PspStatusResult } from "./types.ts";

// Vocabulario real de `status()` de Webpay Plus, tomado de
// `record_payment_checkout_result` (20261018235000) — la única función de
// este repo que ya valida una respuesta real de `status()`/`commit()`.
// AUTHORIZED/CAPTURED/PARTIALLY_NULLIFIED ahí mapean a nuestro 'paid' (Webpay
// Plus captura en el commit; la liberación al proveedor es un flujo
// aparte). Cualquier otro status (FAILED, REJECTED, NULLIFIED, REVERSED,
// INITIALIZED) significa "Webpay no tiene la plata capturada todavía".
const PSP_CAPTURED_STATUSES = new Set(["AUTHORIZED", "CAPTURED", "PARTIALLY_NULLIFIED"]);

// Estados locales en los que, en algún momento, SÍ se capturó la plata del
// cliente (incluye lo ya liberado/reembolsado/en disputa: todos pasaron por
// 'paid' antes). Ninguno de los dos lados decide el estado final: solo se
// compara para detectar divergencia (R-04: la custodia no se libera aquí).
const LOCAL_CAPTURED_STATUSES = new Set<CandidatePayment["status"]>([
  "paid",
  "release_pending",
  "released",
  "refunded",
  "disputed",
]);

export function classifyDivergence(
  local: CandidatePayment,
  psp: PspStatusResult,
): DivergenceKind | null {
  if (!psp) return "psp_not_found";
  if (psp.amountClp !== local.grossAmountClp) return "amount_mismatch";

  const localCaptured = LOCAL_CAPTURED_STATUSES.has(local.status);
  const pspCaptured = PSP_CAPTURED_STATUSES.has(psp.status);
  if (localCaptured !== pspCaptured) return "status_mismatch";

  return null;
}
