import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import type { JwtClaims } from "./auth.ts";
export function createSupabaseJwtVerifier() {
  return async (token: string): Promise<JwtClaims> =>{
    const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false
      }
    });
    const { data, error } = await supabase.auth.getUser(token);
    return error || !data.user ? null : {
      sub: data.user.id
    };
  };
}
