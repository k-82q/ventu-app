/**
 * Cuenta del usuario — lecturas desde Supabase.
 * RLS: profiles_select_own, addresses_select_own, payment_methods_select_own;
 * escrituras propias vía profiles_update_own.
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

export interface CreateAddressInput {
  line: string;
  detail: string;
  label?: string;
  isDefault: boolean;
}

/**
 * Alta de dirección. No es una mutación financiera (R-02 no aplica): el
 * INSERT directo vía RLS (`addresses_insert_own`) es el mismo patrón que
 * usan las lecturas de esta cuenta. Si queda como predeterminada, primero
 * desmarca la anterior (`addresses_update_own`): solo una propone el
 * embudo de reserva.
 */
export async function createAddress(input: CreateAddressInput): Promise<Address> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  if (input.isDefault) {
    const { error: unsetError } = await supabase
      .from("addresses")
      .update({ is_default: false })
      .eq("profile_id", user.id)
      .eq("is_default", true);
    if (unsetError) throw new Error(`Dirección predeterminada: ${unsetError.message}`);
  }

  const { data, error } = await supabase
    .from("addresses")
    .insert({
      profile_id: user.id,
      line: input.line.trim(),
      detail: input.detail.trim(),
      label: input.label?.trim() || null,
      is_default: input.isDefault,
    })
    .select("id, line, detail, label, is_default")
    .single();
  if (error) throw new Error(`Direcciones: ${error.message}`);

  return {
    id: data.id,
    line: data.line,
    detail: data.detail,
    label: data.label ?? undefined,
    isDefault: data.is_default,
  };
}

/**
 * Marca una dirección como predeterminada: desmarca la anterior y marca la
 * nueva en dos UPDATE separados (mismo patrón que `createAddress`, sin
 * transacción porque RLS ya limita cada fila al dueño).
 */
export async function setDefaultAddress(id: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { error: unsetError } = await supabase
    .from("addresses")
    .update({ is_default: false })
    .eq("profile_id", user.id)
    .eq("is_default", true);
  if (unsetError) throw new Error(`Dirección predeterminada: ${unsetError.message}`);

  const { error } = await supabase
    .from("addresses")
    .update({ is_default: true })
    .eq("id", id);
  if (error) throw new Error(`Dirección predeterminada: ${error.message}`);
}

export async function deleteAddress(id: string): Promise<void> {
  const { error } = await supabase.from("addresses").delete().eq("id", id);
  if (error) throw new Error(`Dirección: ${error.message}`);
}

/**
 * Cambia la comuna del cliente (`profiles.default_comuna_id`, ya existía
 * en el esquema). No es dato financiero: INSERT/UPDATE directo vía RLS
 * (`profiles_update_own`), igual que el resto de esta cuenta.
 */
export async function updateDefaultComuna(comunaId: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { error } = await supabase
    .from("profiles")
    .update({ default_comuna_id: comunaId })
    .eq("id", user.id);
  if (error) throw new Error(`Comuna: ${error.message}`);
}

/** Nombre y móvil (ya validados con `personalDataSchema`); RUT y correo no se tocan. */
export async function updatePersonalData(input: { fullName: string; phone: string | null }): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");

  const { error } = await supabase
    .from("profiles")
    .update({ full_name: input.fullName, phone: input.phone })
    .eq("id", user.id);
  if (error) throw new Error(`Datos personales: ${error.message}`);
}
