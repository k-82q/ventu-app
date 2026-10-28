const KEY_BYTES = 32;
const IV_BYTES = 12;

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function encodeBase64(value: Uint8Array): string {
  let binary = "";
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function bufferSource(value: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(value.byteLength);
  copy.set(value);
  return copy.buffer;
}

async function importKey(encoded: string): Promise<CryptoKey> {
  const raw = decodeBase64(encoded);
  if (raw.length !== KEY_BYTES) throw new Error("CONFIRMATION_CODE_KEY_INVALID");
  return crypto.subtle.importKey("raw", bufferSource(raw), "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptConfirmationCode(code: string, encodedKey: string): Promise<string> {
  if (!/^\d{6}$/.test(code)) throw new Error("CONFIRMATION_CODE_INVALID");
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await importKey(encodedKey),
    new TextEncoder().encode(code),
  );
  return `v1:${encodeBase64(iv)}:${encodeBase64(new Uint8Array(encrypted))}`;
}

export async function decryptConfirmationCode(ciphertext: string, encodedKey: string): Promise<string> {
  const parts = ciphertext.split(":");
  if (parts.length !== 3 || parts[0] !== "v1") throw new Error("CONFIRMATION_CODE_INVALID");
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bufferSource(decodeBase64(parts[1])) },
    await importKey(encodedKey),
    bufferSource(decodeBase64(parts[2])),
  );
  const code = new TextDecoder().decode(plaintext);
  if (!/^\d{6}$/.test(code)) throw new Error("CONFIRMATION_CODE_INVALID");
  return code;
}
