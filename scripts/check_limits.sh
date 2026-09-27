#!/usr/bin/env bash
# Verifica los techos de tamaño y los nombres de archivo prohibidos.
#
# Prohibiciones 8, 9 y 10 de `.kiro/steering/prohibiciones.md`:
#   - 250 líneas por archivo de código (.ts, .tsx)
#   - 60 líneas por función/componente (delegado a ESLint)
#   - Ningún archivo llamado utils, helpers, common, misc o shared
#
# Uso: check_limits.sh [ARCHIVO ...]. Sin argumentos revisa src/.
# Sale con 1 si hay alguna violación.
set -uo pipefail

MAX_FILE=250
FORBIDDEN_NAMES="utils helpers common misc shared"

# Directorios eximidos del techo de líneas
EXEMPT_PATTERNS="supabase/migrations/ node_modules/ src/api/mock.ts src/api/client.ts .expo/ src/theme/components.native.tsx"

FAILED=0
PROBLEMS=()

check_file() {
  local file="$1"

  # Saltar archivos eximidos
  for pat in $EXEMPT_PATTERNS; do
    case "$file" in
      *"$pat"*) return 0 ;;
    esac
  done

  # Solo .ts y .tsx
  case "$file" in
    *.ts|*.tsx) ;;
    *) return 0 ;;
  esac

  [ -f "$file" ] || return 0

  # Nombre prohibido (sin extensión)
  local stem
  stem="$(basename "$file")"
  stem="${stem%%.*}"
  for name in $FORBIDDEN_NAMES; do
    if [ "$stem" = "$name" ]; then
      PROBLEMS+=("$file: nombre prohibido '$stem' (prohibición 10). Divide por recurso o dominio.")
      FAILED=1
    fi
  done

  # Techo de líneas
  local lines
  lines="$(wc -l < "$file")"
  if [ "$lines" -gt "$MAX_FILE" ]; then
    PROBLEMS+=("$file: $lines líneas > $MAX_FILE (prohibición 8)")
    FAILED=1
  fi
}

# Argumentos o búsqueda por defecto
if [ $# -gt 0 ]; then
  for f in "$@"; do
    check_file "$f"
  done
else
  while IFS= read -r -d '' f; do
    check_file "$f"
  done < <(find src -type f \( -name "*.ts" -o -name "*.tsx" \) -print0 2>/dev/null)
fi

for p in "${PROBLEMS[@]+"${PROBLEMS[@]}"}"; do
  echo "$p" >&2
done

if [ "$FAILED" -ne 0 ]; then
  echo "" >&2
  echo "${#PROBLEMS[@]} violación(es) de techo o de nombre." >&2
  exit 1
fi
exit 0
