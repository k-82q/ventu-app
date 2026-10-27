export const OTP_OFFLINE_MESSAGE = "Necesitas conexión para confirmar el servicio.";

export function normalizeOtp(value: string): string {
  return value.replace(/\D/g, "").slice(0, 6);
}

export function isValidOtp(value: string): boolean {
  return /^\d{6}$/.test(value);
}

export function canSubmitOtp(value: string, online: boolean | undefined): boolean {
  return isValidOtp(value) && online === true;
}
