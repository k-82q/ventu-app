import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { decryptConfirmationCode, encryptConfirmationCode } from "../confirmation-codes/secure-code.ts";

const KEY = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

Deno.test("encrypts and decrypts six-digit codes without storing plaintext", async () => {
  const ciphertext = await encryptConfirmationCode("918273", KEY);
  assertEquals(ciphertext.includes("918273"), false);
  assertEquals(await decryptConfirmationCode(ciphertext, KEY), "918273");
});

Deno.test("rejects the wrong encryption key", async () => {
  const ciphertext = await encryptConfirmationCode("918273", KEY);
  await assertRejects(() => decryptConfirmationCode(ciphertext, "AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE="));
});
