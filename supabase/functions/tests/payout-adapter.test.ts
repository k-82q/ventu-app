import { assertEquals } from "jsr:@std/assert@1";
import { createPayoutAdapterHandler } from "../payout-adapter/index.ts";

Deno.test("fails closed while no approved transfer provider is configured", async () => {
  const response = await createPayoutAdapterHandler({ approved: false })(new Request("http://localhost/payout", { method: "POST" }));
  assertEquals(response.status, 503);
  assertEquals(await response.json(), { ok: false, error: { code: "PAYOUT_NOT_CONFIGURED" } });
});
