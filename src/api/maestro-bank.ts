/**
 * Datos bancarios del maestro para recibir transferencias.
 * RLS: provider_bank_accounts_select_own/insert_own/update_own
 * (migración 20261009000100_provider_bank_accounts.sql). No es dato de
 * tarjeta (R-01) ni mutación financiera (R-02): solo guarda a dónde
 * transferir, no mueve dinero.
 */

import { supabase } from "@/lib/supabase";
import type { BankAccount, BankAccountType } from "./provider-settings-types";

type Row = Record<string, unknown>;

function mapAccount(r: Row): BankAccount {
  return {
    bankName: r.bank_name as string,
    accountType: r.account_type as BankAccountType,
    accountNumber: r.account_number as string,
    holderName: r.holder_name as string,
    holderRut: r.holder_rut as string,
  };
}

/** `null` cuando el maestro aún no los ingresa (TanStack Query no acepta `undefined`). */
export async function getBankAccount(): Promise<BankAccount | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { data, error } = await supabase
    .from("provider_bank_accounts")
    .select("bank_name, account_type, account_number, holder_name, holder_rut")
    .eq("provider_id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Datos bancarios: ${error.message}`);
  return data ? mapAccount(data as unknown as Row) : null;
}

/**
 * Alta/edición de datos bancarios: un `upsert` sobre la clave primaria
 * `provider_id`. Guardar la cuenta no habilita pagos: `payout_ready` solo
 * puede cambiarlo el flujo confiable de onboarding/PSP del backend.
 */
export async function saveBankAccount(input: BankAccount): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { error } = await supabase.from("provider_bank_accounts").upsert({
    provider_id: user.id,
    bank_name: input.bankName.trim(),
    account_type: input.accountType,
    account_number: input.accountNumber.trim(),
    holder_name: input.holderName.trim(),
    holder_rut: input.holderRut.trim(),
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(`Datos bancarios: ${error.message}`);
}
