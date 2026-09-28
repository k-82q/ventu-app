# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Unreleased]

### Added
- Explorar · búsqueda. El buscador de la cabecera abre `/buscar`: input con debounce
  de 300 ms (`features/catalog/use-debounced-value.ts`, sin dependencias nuevas) y
  `searchServices(term, comunaId?)` en `src/api/catalog.ts`, que filtra servicios
  activos por título con `ilike` (escapa `%` y `_`) dentro de la comuna elegida. Cada
  resultado lleva a su oficio. `getFeaturedServices` comparte el select y el mapeo;
  su firma no cambia.
- Explorar · selector de comuna. La comuna de la cabecera (antes «Providencia» fijo)
  abre `ComunaPickerSheet` con «Todas las comunas» y la tabla `comunas`. La elección se
  guarda con `src/lib/device-preferences` (`ventu.exploreComunaId`) vía
  `features/catalog/comuna.ts`; si el almacén falla vale para la sesión y se avisa.
  `getCategories` y `getFeaturedServices` aceptan `comunaId` opcional y acotan a los
  maestros con `provider_profiles.comuna_id` igual (`src/api/comunas.ts`); sin él
  devuelven todo, como antes. Tipo nuevo `Comuna` en `types.ts`.
- Direcciones · «Agregar dirección» abre `cuenta/direccion-nueva`: alias, calle y
  número, detalle y predeterminada, validados con zod (`features/account/address-schema.ts`,
  `use-address-form.ts`). `createAddress` en `src/api/account.ts` inserta directo en
  `addresses` (RLS `addresses_insert_own`); si la nueva es predeterminada, antes desmarca
  la anterior (`addresses_update_own`). `useCreateAddress` invalida `["addresses"]`.
- Agenda del maestro · «Llamar» abre el marcador con `tel:` en vez del toast.
  `MaestroVisit` suma `clientPhone`, leído de `profiles.phone` del cliente (RLS
  `profiles_select_booking_participant`) o, si falta, del «Contacto:» que el embudo
  de reserva deja en `bookings.notes`. Sin teléfono, o si el dispositivo no puede
  llamar, se avisa con un toast.
- OBS-31 · Catálogo nativo. Las lecturas de categorías, servicios y proveedores
  ahora consultan Supabase vía `src/api/catalog.ts` y `src/api/catalog-providers.ts`
  en lugar de mock.ts. `client.ts` reexporta el catálogo y conserva mocks para las
  funciones que aún no migran (maestro, booking, cuenta). `FeaturedService` se mueve
  a `types.ts`. El conteo de proveedores por categoría, el precio mínimo del maestro,
  la próxima disponibilidad y las reseñas se calculan con queries reales (RLS
  `authenticated`). Dinero siempre entero vía `Number()` sobre bigint de PostgreSQL.
- OBS-23 · Tarea 6: verificación final. Smoke test en web contra Supabase real
  (login → tabs → logout → login, rutas protegidas, credenciales inválidas) y de
  cierre/reapertura con `src/lib` real sobre un SecureStore simulado: la sesión
  (~2,4 KB, 4 trozos) se restaura; un trozo perdido o un token vencido la borran.
  Queda repetir la reapertura en dispositivo real.
- OBS-23 · Tarea 5: protección de rutas. Todas las rutas privadas pasan al grupo
  `src/app/(app)/` (las URLs no cambian), cuyo layout redirige a `/login` sin sesión,
  incluida la expiración o revocación en uso. `(maestro)` exige además
  `profiles.is_provider`, leído de Supabase (`src/api/profiles.ts`, `useUserRoles`).
  Perfil muestra «Modo maestro» solo a proveedores y agrega «Cerrar sesión». La caché
  de TanStack Query se vacía cada vez que no hay sesión.
- OBS-23 · Tarea 4: pantallas de acceso en `src/app/(auth)/` — `login` y `register` con
  validación zod antes de enviar, botón deshabilitado con indicador durante la
  petición, error genérico que no revela si la cuenta existe, y estado «Revisa tu
  correo» cuando Supabase exige confirmación. El layout de `(auth)` redirige a las
  tabs en cuanto hay sesión. Lógica de formulario en `src/features/auth/`.
- OBS-23 · Tarea 3: `AuthProvider` + `useAuth()` en `src/providers/AuthProvider.tsx`.
  Restaura la sesión al montar, se suscribe a `onAuthStateChange` y cancela al
  desmontar. `src/app/_layout.tsx` lo monta en la raíz y mantiene el splash hasta que
  fuentes y sesión están listas. `src/lib/auth.ts` reexporta los tipos de sesión.
- OBS-23 · Tarea 2: funciones de autenticación en `src/lib/auth.ts` (`signIn`, `signUp`,
  `signOut`, `getSession`, `onAuthStateChange`). `signUp` envía `full_name` en
  `options.data` para el trigger `handle_new_user`. Los errores se lanzan como
  `AuthFailure` tipado (`src/lib/auth-errors.ts`); credenciales inválidas, correo
  existente y correo sin confirmar comparten un solo tipo para no revelar si la
  cuenta existe.
- OBS-23 · Tarea 1: cliente Supabase único en `src/lib/supabase.ts`, con la sesión
  persistida en SecureStore mediante `src/lib/secure-session-storage.ts` (troceada en
  entradas de ≤1800 bytes por el límite de ~2048 bytes de SecureStore). En web la
  sesión vive solo en memoria. El refresco del token se pausa en segundo plano.
  Sin la opción `lock` (obsoleta desde supabase-js 2.117: el cliente coordina el
  refresco sin lock; hay un solo cliente por app).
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
