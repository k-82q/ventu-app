/**
 * Comuna elegida en Explorar. Se guarda en el dispositivo (no es
 * secreta) vía `src/lib/device-preferences`; null = todas las comunas.
 * Si el almacén falla se avisa y se degrada a «todas»: Explorar carga
 * igual, solo no recuerda la elección.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/api/client";
import { readPreference, writePreference } from "@/lib/device-preferences";

const KEY = "ventu.exploreComunaId";
const SELECTED_KEY = ["explore-comuna"] as const;

async function loadSelected(): Promise<string | null> {
  try {
    return (await readPreference(KEY)) || null;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`[explore-comuna] load falló, se usan todas: ${reason}`);
    return null;
  }
}

export const useComunas = () =>
  useQuery({ queryKey: ["comunas"], queryFn: api.getComunas, staleTime: Infinity });

/** `ready` en false solo mientras se lee la preferencia guardada. */
export function useSelectedComuna() {
  const selected = useQuery({ queryKey: SELECTED_KEY, queryFn: loadSelected, staleTime: Infinity });
  const comunas = useComunas();
  const id = selected.data ?? null;
  const name = id ? comunas.data?.find((c) => c.id === id)?.name : undefined;
  return { ready: !selected.isPending, id, name };
}

/** Aplica la comuna (o null para todas) al instante y la guarda; si guardar
    falla la elección vale para esta sesión y la mutación queda en error. */
export function useSelectComuna() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | null) => writePreference(KEY, id ?? ""),
    onMutate: (id) => qc.setQueryData(SELECTED_KEY, id),
  });
}
