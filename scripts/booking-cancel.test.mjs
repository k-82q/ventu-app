import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CANCEL_ERROR_MESSAGE,
  CANCEL_REASON_MAX,
  cancelAttempt,
  cancelErrorOutcome,
  cancelReasonError,
  canOfferCancel,
  CANCEL_RESULT_NOTE,
  cancelErrorCode,
  cancelErrorMessage,
} from "../src/features/booking/cancel-booking.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Motivo: 1–500 como el backend (mínimo tras trim, máximo sobre el texto crudo).
assert.equal(CANCEL_REASON_MAX, 500);
assert.equal(cancelReasonError(""), "empty");
assert.equal(cancelReasonError("   "), "empty");
assert.equal(cancelReasonError("x"), undefined);
assert.equal(cancelReasonError("x".repeat(500)), undefined);
assert.equal(cancelReasonError("x".repeat(501)), "too_long");
assert.equal(cancelReasonError(` ${"x".repeat(499)} `), "too_long");

// Key: una por intento; se mantiene en reintento manual, se regenera si cambia el motivo.
let n = 0;
const newKey = () => `key-${++n}`;
const first = cancelAttempt(undefined, "No puedo ese día", newKey);
assert.deepEqual(first, { idempotencyKey: "key-1", reason: "No puedo ese día" });
assert.equal(cancelAttempt(first, "No puedo ese día", newKey), first);
assert.equal(cancelAttempt(first, "  No puedo ese día ", newKey).idempotencyKey, "key-1");
const changed = cancelAttempt(first, "Cambié de planes", newKey);
assert.equal(changed.idempotencyKey, "key-2");
assert.equal(changed.reason, "Cambié de planes");
assert.match(cancelAttempt(undefined, "x", () => crypto.randomUUID()).idempotencyKey, /^[A-Za-z0-9._:-]{1,128}$/);

// Oferta del botón: el backend decide el resto (in_progress deriva a soporte).
for (const status of ["requested", "accepted", "in_progress"]) assert.equal(canOfferCancel(status), true);
for (const status of ["completion_requested", "completed", "rejected", "cancelled"]) assert.equal(canOfferCancel(status), false);

// Errores: soporte, refresco o mensaje; nunca reintento automático.
assert.equal(cancelErrorOutcome("CANCELLATION_REQUIRES_SUPPORT"), "support");
assert.equal(cancelErrorOutcome("BOOKING_ALREADY_CANCELLED"), "refresh");
assert.equal(cancelErrorOutcome("BOOKING_STATE_CONFLICT"), "refresh");
assert.equal(cancelErrorOutcome("CANCELLATION_WINDOW_NOT_ALLOWED"), "message");
assert.equal(cancelErrorOutcome(undefined), "message");
for (const code of [
  "CANCELLATION_REQUIRES_SUPPORT", "BOOKING_ALREADY_CANCELLED", "BOOKING_STATE_CONFLICT",
  "CANCELLATION_WINDOW_NOT_ALLOWED", "POLICY_NOT_CONFIGURED", "POLICY_INVALID",
  "PAYMENT_NOT_REFUNDABLE", "REFUND_AMOUNT_EXCEEDS_AVAILABLE", "REFUND_RECONCILIATION_REQUIRED",
  "LEDGER_STATE_CONFLICT", "IDEMPOTENCY_MISMATCH", "FORBIDDEN", "SUSPENDED_ACTOR",
  "BOOKING_NOT_FOUND", "INVALID_INPUT", "UNAUTHENTICATED", "CANCELLATION_FAILED", "offline", "default",
]) assert.ok(CANCEL_ERROR_MESSAGE[code]?.trim(), `copy for ${code}`);

// Copy aprobado.
class Offline extends Error { constructor() { super("x"); this.name = "OfflineActionError"; } }
const commandError = (code) => Object.assign(new Error("genérico del backend"), { code });
assert.equal(cancelErrorCode(new Offline()), "offline");
assert.equal(cancelErrorMessage(new Offline()), "Necesitas conexión para cancelar la reserva. No se canceló nada.");
assert.equal(cancelErrorMessage(commandError("CANCELLATION_WINDOW_NOT_ALLOWED")), "Ya no es posible cancelar esta reserva en línea. Si necesitas ayuda, abre un caso.");
assert.equal(cancelErrorMessage(commandError("LEDGER_STATE_CONFLICT")), "No pudimos cancelar automáticamente por el estado del pago. Abre un caso para revisarlo.");
assert.equal(cancelErrorMessage(commandError("POLICY_INVALID")), "La cancelación en línea no está disponible por ahora. Intenta más tarde o abre un caso.");
assert.equal(cancelErrorMessage(commandError("ALGO_NUEVO")), "No pudimos cancelar la reserva. Intenta de nuevo.");
assert.equal(cancelErrorMessage(new Error("network")), "No pudimos cancelar la reserva. Intenta de nuevo.");
assert.equal(CANCEL_RESULT_NOTE.refund_pending, "Solicitamos el reembolso. Aún no se ha devuelto el dinero; te avisaremos cuando se procese.");
assert.doesNotMatch(Object.values(CANCEL_RESULT_NOTE).join(" "), /devolvimos|reembolsamos|ya tienes/i);
assert.equal(CANCEL_RESULT_NOTE.cancelled, "No se realizó ningún cobro.");
assert.equal(CANCEL_RESULT_NOTE.refunded, "No quedaba saldo por reembolsar.");

// Sin montos ni porcentajes calculados en el cliente.
const pure = read("src/features/booking/cancel-booking.ts");
const sheet = read("src/components/CancelBookingSheet.tsx");
for (const source of [pure, sheet]) {
  assert.doesNotMatch(source, /refundPercent|amountClp|parseFloat|\* *\d+ *\/ *100/);
}

// Comando: solo bookingId + reason, con la key del intento.
const commands = read("src/lib/commands.ts");
const command = read("src/api/booking-cancel.ts");
assert.match(commands, /"booking-cancel": \{ bookingId: string; reason: string \}/);
assert.match(command, /invokeCommand<"booking-cancel", BookingCancellation>\("booking-cancel", \{\s*bookingId: input\.bookingId,\s*reason: input\.reason,\s*\}, \{ idempotencyKey: input\.idempotencyKey \}\)/);
assert.match(command, /export interface BookingCancellation/);
assert.match(read("src/api/client.ts"), /export \{ cancelBooking \} from "\.\/booking-cancel"/);

// Hook: bloqueado offline (OBS-70), sin reintento, invalida queries de reserva.
const queries = read("src/features/booking/queries.ts");
const hook = queries.slice(queries.indexOf("export const useCancelBooking"));
assert.ok(hook.length > 0 && queries.includes("export const useCancelBooking"));
assert.match(hook, /runOnlineAction\(\(\) => api\.cancelBooking\(input\)\)/);
assert.match(hook, /retry: false/);
assert.match(hook, /networkMode: "always"/);
for (const key of ['"bookings"', '"booking", bookingId', '"maestro-visits"', '"job-requests"', '"booking-permissions"']) {
  assert.ok(hook.includes(`queryKey: [${key}]`), `invalidates ${key}`);
}

// UI: componente propio, deriva a soporte, muestra el estado de pago del backend.
assert.match(sheet, /useCancelBooking/);
assert.match(sheet, /pathname: "\/soporte", params: \{ bookingId \}/);
assert.match(sheet, /PAYMENT_STATUS_LABEL\[result\.paymentStatus\]/);
const detail = ["src/app/(app)/reserva/[id].tsx", "src/components/BookingDetailBody.tsx", "src/components/ProviderOtpForm.tsx"].map(read).join("\n");
assert.match(detail, /<CancelBookingSheet/);
assert.doesNotMatch(detail, /booking-cancel|cancelBooking\(/);

console.log("booking-cancel tests passed");
