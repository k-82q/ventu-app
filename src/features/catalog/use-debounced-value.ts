/**
 * Devuelve `value` recién cuando deja de cambiar por `delayMs`. Sirve
 * para no consultar Supabase en cada tecla del buscador.
 */

import React from "react";

export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = React.useState(value);
  React.useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}
