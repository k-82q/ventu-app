import type { CandidatePayment, DivergenceKind, PspStatusResult } from "./types.ts";

// Estados locales que Webpay consideraría "AUTHORIZED" si está de acuerdo
// con nosotros. Ninguno de los dos lados decide el estado final: solo se
// compara para detectar divergencia (R-04: la custodia no se libera aquí).
const AUTHORIZED_LOCAL_STATUSES = new Set<CandidatePayment["status"]>([
  "authorized_or_held",
  "paid",
  "release_pending",
  "released",
  "refund_pending",
  "refunded",
]);

export function classifyDivergence(
  local: CandidatePayment,
  psp: PspStatusResult,
): DivergenceKind | null {
  if (!psp) return "psp_not_found";
  if (psp.amountClp !== local.amountClp) return "amount_mismatch";

  const localAuthorized = AUTHORIZED_LOCAL_STATUSES.has(local.status);
  const pspAuthorized = psp.status === "AUTHORIZED";
  if (localAuthorized !== pspAuthorized) return "status_mismatch";

  return null;
}
