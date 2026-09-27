/**
 * Cuenta del usuario — lecturas desde Supabase.
 * RLS: profiles_select_own, addresses_select_own, payment_methods_select_own.
 */

import { supabase } from "@/lib/supabase";
import type { Address, PaymentMethod, UserProfile } from "./types";

type Row = Record<string, unknown>;

const toInitials = (name: string): string =>
  name.split(" ").slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

export async function getUserProfile(): Promise<UserProfile> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, phone, rut, created_at, comunas(name)")
    .eq("id", user.id)
    .single();
  if (error) throw new Error(`Perfil: ${error.message}`);

  const comuna = data.comunas as unknown as Row | null;
  return {
    name: data.full_name,
    initials: toInitials(data.full_name),
    email: user.email ?? "",
    phone: data.phone ?? "",
    rut: data.rut ?? "",
    comuna: (comuna?.name as string) ?? "",
    memberSince: new Date(data.created_at).toLocaleDateString("es-CL", {
      month: "long", year: "numeric",
    }),
  };
}

export async function getPaymentMethods(): Promise<PaymentMethod[]> {
  const { data, error } = await supabase
    .from("payment_methods")
    .select("id, brand, last4, exp_label, holder, is_default")
    .order("is_default", { ascending: false });
  if (error) throw new Error(`Medios de pago: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id,
    brand: r.brand as PaymentMethod["brand"],
    last4: r.last4,
    expLabel: r.exp_label ?? undefined,
    holder: r.holder,
    isDefault: r.is_default,
  }));
}

export async function getAddresses(): Promise<Address[]> {
  const { data, error } = await supabase
    .from("addresses")
    .select("id, line, detail, label, is_default")
    .order("is_default", { ascending: false });
  if (error) throw new Error(`Direcciones: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id,
    line: r.line,
    detail: r.detail,
    label: r.label ?? undefined,
    isDefault: r.is_default,
  }));
}
