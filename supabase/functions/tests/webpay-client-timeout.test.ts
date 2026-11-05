import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { webpayClient } from "../_shared/webpay-client.ts";

// Virtual clock: fires only the earliest pending timer, so a 12 s Transbank
// response can be simulated without waiting 12 s of wall time.
function withSlowWebpay(delayMs: number) {
  const timers = new Map<number, { ms: number; fn: () => void }>();
  let nextId = 0;
  const real = { setTimeout, clearTimeout, fetch };
  globalThis.setTimeout = ((fn: () => void, ms = 0) => {
    timers.set(++nextId, { ms, fn });
    return nextId;
  }) as unknown as typeof setTimeout;
  globalThis.clearTimeout = ((id: number) => void timers.delete(id)) as unknown as typeof clearTimeout;
  globalThis.fetch = (_input, init) =>
    new Promise((resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      setTimeout(() => resolve(Response.json({ type: "NULLIFIED", balance: 15_000, response_code: 0 })), delayMs);
    });
  Deno.env.set("WEBPAY_COMMERCE_CODE", "597055555532");
  Deno.env.set("WEBPAY_API_KEY", "test-key");
  return {
    fireEarliest() {
      const [id, timer] = [...timers].sort(([, a], [, b]) => a.ms - b.ms)[0];
      timers.delete(id);
      timer.fn();
    },
    restore() {
      Object.assign(globalThis, real);
    },
  };
}

Deno.test("refund waits for a Transbank response slower than 10 s", async () => {
  const clock = withSlowWebpay(12_000);
  try {
    const pending = webpayClient.refund!("token", 7_000);
    clock.fireEarliest();
    assertEquals((await pending).balance, 15_000);
  } finally {
    clock.restore();
  }
});

Deno.test("refund still aborts when Transbank takes longer than 30 s", async () => {
  const clock = withSlowWebpay(31_000);
  try {
    const pending = webpayClient.refund!("token", 7_000);
    clock.fireEarliest();
    await assertRejects(() => pending, DOMException);
  } finally {
    clock.restore();
  }
});

for (const call of ["commit", "status"] as const) {
  Deno.test(`${call} keeps aborting after 10 s`, async () => {
    const clock = withSlowWebpay(12_000);
    try {
      const pending = webpayClient[call]("token");
      clock.fireEarliest();
      await assertRejects(() => pending, DOMException);
    } finally {
      clock.restore();
    }
  });
}
