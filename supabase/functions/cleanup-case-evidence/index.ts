import { createClient } from "npm:@supabase/supabase-js@2.117.2";

type CleanupClient = {
  rpc: (name: string, params?: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
  remove: (paths: string[]) => Promise<{ data: unknown; error: unknown }>;
};

function client(): CleanupClient {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  const storage = supabase.storage.from("case-attachments");
  return {
    rpc: async (name, params) => await supabase.rpc(name, params),
    remove: async (paths) => await storage.remove(paths),
  };
}

export async function cleanupExpiredEvidence(
  cleanupClient = client(),
): Promise<{ requested: string[]; deleted: string[] }> {
  const listed = await cleanupClient.rpc("cleanup_case_evidence_staging");
  if (listed.error) throw listed.error;
  const paths = ((listed.data as Array<{ path: string }> | null) ?? []).map(({ path }) => path);
  if (!paths.length) return { requested: [], deleted: [] };

  const removed = await cleanupClient.remove(paths);
  const failed = removed.error;
  if (failed) {
    const message = failed instanceof Error ? failed.message : String(failed);
    throw new Error(`STORAGE_CLEANUP_FAILED:${message}`);
  }

  const finalized = await cleanupClient.rpc("finalize_case_evidence_cleanup", { p_paths: paths });
  if (finalized.error) throw finalized.error;
  const deleted = ((finalized.data as Array<{ path: string }> | null) ?? []).map(({ path }) => path);
  return { requested: paths, deleted };
}

if (import.meta.main) {
  const authorization = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  Deno.serve(async (request) => {
    if (!authorization || request.method !== "POST" || request.headers.get("Authorization") !== `Bearer ${authorization}`) {
      return new Response("Unauthorized", { status: 401 });
    }
    try {
      return new Response(JSON.stringify({ ok: true, data: await cleanupExpiredEvidence() }), {
        headers: { "Content-Type": "application/json" },
      });
    } catch {
      return new Response(JSON.stringify({ ok: false, error: "STORAGE_CLEANUP_FAILED" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
  });
}
