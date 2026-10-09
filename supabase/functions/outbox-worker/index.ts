import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { checkExpoReceipts, sendExpoPush } from "./expo.ts";
import { sendResendEmail } from "./resend.ts";
import { createRpcOutboxStore } from "./store.ts";
import { createOutboxHandler } from "./worker.ts";

function batchSize(value: string | undefined) {
  const parsed = Number(value ?? "25");
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 100 ? parsed : 25;
}

const client = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false } },
);

const rpcClient = {
  async rpc(name: string, args: Record<string, unknown>) {
    const { data, error } = await client.rpc(name, args);
    return { data, error };
  },
};

const expoConfig = { accessToken: Deno.env.get("EXPO_ACCESS_TOKEN") };
const handler = createOutboxHandler({
  store: createRpcOutboxStore(
    rpcClient,
    crypto.randomUUID(),
    batchSize(Deno.env.get("OUTBOX_BATCH_SIZE")),
  ),
  transports: {
    sendEmail: (input) =>
      sendResendEmail(input, {
        apiKey: Deno.env.get("RESEND_API_KEY") ?? "",
        from: Deno.env.get("RESEND_FROM") ?? "",
      }),
    sendPush: (input) => sendExpoPush(input, expoConfig),
    checkPushReceipts: (tickets) => checkExpoReceipts(tickets, expoConfig),
  },
  workerToken: Deno.env.get("OUTBOX_WORKER_TOKEN") ?? "",
});

if (import.meta.main) Deno.serve(handler);
