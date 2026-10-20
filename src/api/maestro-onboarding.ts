/**
 * Onboarding del maestro para cobrar: estado de habilitación
 * (`provider_profiles.onboarding_status`/`payout_ready`) y si ya dejó
 * datos bancarios. Solo lectura — activar el pago real es flujo aparte
 * (R-02, no existe todavía la Edge Function de retiro).
 */

import { supabase } from "@/lib/supabase";
import type { ProviderOnboarding } from "./types";

export async function getProviderOnboarding(): Promise<ProviderOnboarding> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const [profile, bankAccount] = await Promise.all([
    supabase.rpc("get_my_provider_onboarding"),
    supabase
      .from("provider_bank_accounts")
      .select("provider_id")
      .eq("provider_id", user.id)
      .maybeSingle(),
  ]);
  if (profile.error) throw new Error(`Onboarding: ${profile.error.message}`);
  const onboarding = profile.data?.[0];
  if (!onboarding) throw new Error("Onboarding: no encontramos tu perfil de proveedor.");
  if (bankAccount.error) throw new Error(`Onboarding: ${bankAccount.error.message}`);

  return {
    status: onboarding.onboarding_status,
    payoutReady: onboarding.payout_ready,
    hasBankAccount: bankAccount.data !== null,
  };
}
