# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Unreleased]

### Added
- OBS-23 · Tarea 1: cliente Supabase único en `src/lib/supabase.ts`, con la sesión
  persistida en SecureStore mediante `src/lib/secure-session-storage.ts` (troceada en
  entradas de ≤1800 bytes por el límite de ~2048 bytes de SecureStore). En web la
  sesión vive solo en memoria. El refresco del token se pausa en segundo plano.
- Dependencia `@supabase/supabase-js`.
- `.env.example` con `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`;
  `.env` se agrega a `.gitignore`.
- `make verify` (lint + typecheck + limits), `scripts/check_limits.sh` y configuración
  de ESLint (`eslint`, `eslint-config-expo`), con `max-lines-per-function` (60) en
  `warn` mientras se paga la deuda de pantallas existentes.
- `src/lib/device-preferences.ts`: único acceso a SecureStore para preferencias locales.

### Changed
- `(tabs)/index`, `booking/[providerId]` y `reserva/[id]` bajan del techo de 250 líneas:
  sus bloques pasan a componentes en `src/components/`, las etiquetas de estado a
  `features/booking/constants.ts` y la validación del móvil a `features/booking/phone.ts`.
- `ScreenHeader` acepta contenido bajo la fila del título; reserva y detalle lo reusan.
- `theme-preference` ya no importa SecureStore (P-13) y avisa en vez de tragar errores
  de almacenamiento (P-16).

### Fixed
- Errores de lint de React Compiler: claves de idempotencia creadas en render
  (`Date.now()`/`Math.random()`), `setState` síncrono dentro de efectos (franja por
  defecto y preferencias de notificación) y lectura de ref en render en `toast`.
- Imports sin usar y orden de imports.
