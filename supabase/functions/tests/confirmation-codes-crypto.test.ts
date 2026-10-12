import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert@1";
import {
  generateSixDigitCode,
  sha256Hex,
  timingSafeEqualHex,
} from "../confirmation-codes/crypto.ts";

Deno.test("generateSixDigitCode produces 6 zero-padded digits", () => {
  for (let i = 0; i < 200; i++) {
    const code = generateSixDigitCode();
    assertEquals(code.length, 6);
    assert(/^[0-9]{6}$/.test(code));
  }
});

Deno.test("generateSixDigitCode is not constant across calls", () => {
  const codes = new Set(Array.from({ length: 50 }, () => generateSixDigitCode()));
  assert(codes.size > 1);
});

Deno.test("sha256Hex is deterministic, 64 lowercase hex chars, and input-sensitive", async () => {
  const first = await sha256Hex("123456");
  const second = await sha256Hex("123456");
  const third = await sha256Hex("123457");
  assertEquals(first, second);
  assertNotEquals(first, third);
  assert(/^[0-9a-f]{64}$/.test(first));
});

Deno.test("timingSafeEqualHex matches equal hashes", async () => {
  const hash = await sha256Hex("654321");
  assert(timingSafeEqualHex(hash, hash));
});

Deno.test("timingSafeEqualHex rejects differing hashes", async () => {
  const a = await sha256Hex("000000");
  const b = await sha256Hex("111111");
  assertNotEquals(a, b);
  assertEquals(timingSafeEqualHex(a, b), false);
});

Deno.test("timingSafeEqualHex rejects mismatched lengths without throwing", () => {
  assertEquals(timingSafeEqualHex("ab", "abcd"), false);
});

Deno.test("timingSafeEqualHex rejects malformed hex without throwing", () => {
  assertEquals(timingSafeEqualHex("zz", "ab"), false);
});
