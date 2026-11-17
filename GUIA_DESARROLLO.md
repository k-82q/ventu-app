# Proyecto: VentuAPP

App móvil (Expo/React Native) del marketplace Ventu. Conecta clientes que necesitan
servicios del hogar con maestros (proveedores) que los ofrecen. Mercado Chile, CLP.
Comparte Supabase con la web (Capstone). El núcleo del producto es el pago retenido en
custodia: el cliente paga, el dinero se retiene, y se libera al maestro cuando el
cliente firma la conformidad.

@docs/EXPO_VERSION.md

## Documentos

| Archivo | Qué es | Cuándo leerlo |
|---|---|---|
| `docs/adr/0001-modelo-datos-y-custodia.md` | ADR del modelo de datos canónico | Antes de tocar esquema o tipos |
| `src/api/types.ts` | Contratos de dominio (enums + interfaces) | Antes de crear o modificar un tipo |
| `supabase/migrations/20260926000200_schema.sql` | Tablas + constraints del modelo canónico | Al implementar queries o mutaciones |
| `.kiro/specs/autenticacion-movil/requirements.md` | Requisitos EARS de auth | Al implementar una tarea de auth |
| `.kiro/specs/autenticacion-movil/design.md` | Arquitectura de auth | Antes de tocar auth |
| `.kiro/specs/autenticacion-movil/tasks.md` | Plan de implementación con checkboxes | Para saber qué sigue |
| `.kiro/steering/prohibiciones.md` | **Fuente canónica** de lo prohibido | Siempre |
| `.kiro/steering/structure.md` | **Fuente canónica** del layout y los techos | Siempre |

Los dos archivos de `.kiro/steering/` son la fuente de verdad de las convenciones. Lo que
sigue en este documento es su resumen, para tenerlo en contexto sin cargar los archivos
completos. **Si cambias una convención, cámbiala en steering y después actualiza este
resumen** — nunca al revés.

## Estado del proyecto

**Hecho:**
- Scaffold Expo con expo-router, estructura de features, design system, mocks (OBS-22).
- Esquema canónico Supabase: 5 migraciones aplicadas (enums, schema, RLS,
  functions/triggers, seed). Base conectada y sincronizada.
- Tipos de dominio en `src/api/types.ts` con tres enums separados (booking, payment,
  confirmation).
- Mocks completos en `src/api/mock.ts` y `src/api/client.ts`.
- Pantallas de cliente (tabs: home, reservas, perfil, soporte) y maestro (solicitudes,
  agenda, ingresos, perfil).
- OBS-23 completo (tareas 1–6): cliente Supabase con SecureStore, funciones auth,
  AuthProvider + `useAuth()`, pantallas login/registro con zod, protección de rutas
  por layout (`(app)/` exige sesión, `(auth)/` redirige con sesión), logout con
  limpieza de caché TanStack Query, verificación smoke test contra Supabase real.
- OBS-31: Catálogo nativo — `catalog.ts` + `catalog-providers.ts` reemplazan mocks.
- OBS-32: Reservar desde el móvil — mutaciones conectadas a Edge Functions.
- OBS-30: Transiciones de reserva atómicas (`booking-transition`, CAS por
  `expectedStatus`, un `booking_events` por transición).
- Agenda del maestro con acciones reales de terreno: llamar al cliente
  (`Linking`) e iniciar ruta / marcar terminada vía `booking-transition`.
- Alta de direcciones del cliente (`addresses_insert_own`, no es mutación
  financiera).
- Explorar: búsqueda real (`searchProviders`) y cambio de comuna
  (`profiles.default_comuna_id`); filtro «Solo en tu comuna» en resultados
  por categoría.
- Autogestión del maestro: servicios publicados (activar/pausar/borrar),
  disponibilidad (agregar/borrar franja) y datos bancarios — las tres sobre
  RLS existente u nueva (`provider_bank_accounts`), sin Edge Function.
- Migraciones aplicadas a la base compartida: OBS-30 (`20261008100000`,
  estaba mergeada pero nunca desplegada), `provider_bank_accounts`
  (`20261009000100`) y el fix de recursión infinita en `profiles_update_own`
  (`20261009000200`, ver Invariantes más abajo).
- OBS-41: Solicitudes del maestro gatean Aceptar/Rechazar por
  `booking-permissions` (OBS-97) en vez de mostrarlos siempre; conflicto 409
  invalida y refresca la pantalla.
- OBS-42: registro/rotación/revocación de token push (`src/lib/
  push-notifications.ts`) y deep link al tocar una notificación
  (`src/lib/push-deeplinks.ts`, `src/features/push/use-push-registration.ts`
  wired en `_layout.tsx`) — ver bloqueador de EAS más abajo, código listo
  pero sin probar en vivo todavía.
- OBS-76: `payment-reconcile` concilia pagos locales contra Webpay y
  alerta divergencias por email a `profiles.is_admin`, sin ajustar saldos.
  Tablas nuevas `reconciliation_reports`/`reconciliation_items`. Cliente de
  Webpay movido a `supabase/functions/_shared/webpay-client.ts` (lo
  comparten `payment-checkout` y este job). Detalle en
  `docs/backend/obs-76-payment-reconcile.md`. Desplegado (función +
  migración) pero **con un bug de esquema encontrado después del deploy**
  — ver Pendiente.
- OBS-85 (parcial): vista real de habilitación para cobrar y netos del
  maestro (`src/api/maestro-earnings.ts`, `src/api/maestro-onboarding.ts`,
  `ProviderOnboardingCard` en `ingresos.tsx`). `getEarnings()` deja de ser
  stub. Queda fuera a propósito la apertura del flujo seguro del PSP
  (retiro real) — no existe Edge Function de payout todavía.

**Pendiente (bloqueadores primero):**
- **OBS-76 desplegado con un bug real, fix sin mergear.**
  `payment-reconcile` quedó escrito contra el esquema BASE de `payments`
  (`psp_token`/`amount_clp`), que OBS-50 (Sprint 4) ya había reemplazado
  por `psp_reference`/`gross_amount` — y el token real de Webpay vive en
  `payments.raw->>'token'`, no en `psp_reference`. El fix está en PR
  (`fix/obs-76-schema-drift`) — **mergear y redesplegar antes de
  configurar `RECONCILE_WORKER_TOKEN`**, si no el job corre con datos
  mal leídos. Mientras el secret no esté puesto, el job solo responde 503
  y no toca la base, así que no hay riesgo activo todavía.
- **OBS-42 sin probar en vivo — falta vincular el proyecto a EAS.**
  `app.json` no tiene `extra.eas.projectId`; sin eso
  `getExpoPushTokenAsync` no puede obtener un token real y el registro se
  omite en silencio (logueado con `console.warn`). Hace falta `eas init`
  (o configurar el `projectId` a mano) contra una cuenta/org de Expo — es
  una decisión de cuenta, no de código, así que queda pendiente de
  quien tenga esa cuenta. Además, desde el SDK 53 Expo Go **no recibe
  push remotos**: probar esto en serio requiere un development build
  (`eas build --profile development` o `expo run:android`/`run:ios`).
- Medios de pago: «Agregar tarjeta con Webpay» sigue con toast a propósito
  (R-01/R-02): requiere integración real con el SDK de Transbank/Webpay,
  no es un formulario simple.
- **CORS en preview web**: `booking-transition` (y probablemente
  `booking-create`) están desplegadas con `verify_jwt: true`; el gateway de
  Supabase bloquea el preflight OPTIONS de un browser antes de que la Edge
  Function corra su propio CORS, así que esos comandos fallan con "blocked
  by CORS policy" al probar vía `expo start --web`. **No afecta la app
  nativa** (no hay preflight CORS fuera del navegador), pero si el target
  web importa, el fix es `supabase functions deploy <fn> --no-verify-jwt`
  (las funciones ya verifican el actor por su cuenta vía `verifyActor`).
- **Seguridad (cambio de contraseña): el código del correo no siempre se
  valida.** La app lo pide siempre, pero Supabase solo lo exige con
  «Secure password change» activo (Auth → Providers → Email) **y** sesión
  de más de 24 h; con una sesión más nueva acepta cualquier código. Revisar
  esa opción en staging y prod. En staging, `reauthenticate` respondió 400
  (causa sin confirmar) y luego 429 por límite de correos.
- `getBooking`/`useBooking` (y cualquier lectura `maybeSingle()` sin mapear
  a `null`) puede repetir el bug que tuvo `getBankAccount`: TanStack Query
  v5 no acepta `undefined` como dato resuelto. No se auditó el resto del
  código por esto — solo se corrigió donde se encontró en vivo.

---

## Invariantes del producto — no negociables

Si una tarea parece pedirte saltarte alguno, para y pregunta.

1. **Nunca almacenar PAN/CVV.** Solo `psp_token` + `last4` + marca. (R-01)
2. **Nunca ejecutar mutaciones financieras desde el cliente.** Pasan por Edge Functions
   con idempotencia. (R-02)
3. **Nunca liberar custodia sin confirmación del cliente.** `confirmation_status` debe
   ser `'confirmed'`. (R-04)
4. **Nunca persistir JWT en AsyncStorage.** Solo SecureStore. (R-07)

---

## Reglas de desarrollo

### Tamaño

- **250 líneas por archivo de código. 60 por función/componente.**
- El número es un proxy. La regla real es **una razón para cambiar por módulo**. Si un
  módulo cohesivo pasa del techo, anótalo en la PR y sigue; lo prohibido es partirlo en
  `foo_part2` para bajar el conteo.
- **Template literals largos nunca van en un `.ts`/`.tsx`.** Viven en su propio archivo.
- Prohibidos los nombres `utils`, `helpers`, `common`, `misc`, `shared`.
- Divide por recurso o dominio, nunca por capa técnica genérica.
- **Eximidos:** `supabase/migrations/`, `src/api/mock.ts`, archivos generados.

### Fronteras

- **Ningún import de `@supabase/supabase-js` fuera de `src/lib/` y `src/api/`.**
- **Ningún acceso a SecureStore fuera de `src/lib/`.**
- **Ningún `any` ni `as any`** en firmas públicas de `src/api/` y `src/lib/`.
- **Ningún estado de negocio como string literal.** Enums de `src/api/types.ts`.
- **Las pantallas (`src/app/`) no importan de `src/api/` directo.** Pasan por hooks de
  `src/features/*/queries.ts`.

### Errores y datos

- **Ningún catch vacío.** Todo error se tipea, se propaga o se muestra al usuario.
- **Ningún `console.log(response)` completo.** Filtra tokens.
- **Dinero siempre entero.** Nunca `parseFloat` sobre un precio.

### Proceso

- **Una tarea de `tasks.md` por pull request.**
- **Ninguna dependencia nueva sin justificación en la PR.**
- **Ningún cambio final sin entrada en `CHANGELOG.md`**, en el mismo commit.

### Forma de trabajo

- **Mínimo de líneas.** Solo lo necesario para lo pedido; si una solución sale en
  200 líneas, reescríbela hasta ~50-60. Toca solo las líneas imprescindibles: sin
  refactors, renombres ni limpieza ajena a la tarea.
- **No asumas.** Si falta información (contrato, campo, política, env var,
  comportamiento de Webpay) o hay que modificar/agregar algo fuera del alcance
  pedido, consulta antes de seguir.
- **Test primero.** Método nuevo: escribe los casos (feliz, borde, error), míralos en
  rojo e implementa hasta que pasen. Bug: escribe un test que lo reproduzca, revisa
  en qué falla y recién entonces modifica el código. No borres e iteres a ciegas:
  adapta el código a lo que el test revele.
- **Pagos y retiros:** antes de programar UI o lógica de pagos, validar el circuito
  Webpay en sandbox (cobro, reembolso). Webpay cobra y reembolsa; que pague a
  proveedores **no está demostrado** (OBS-98) — no implementar retiros sin definir
  el riel.
- **Sin secretos ni dinero real:** no imprimir credenciales; no `db push` ni deploy
  sin confirmación.

---

## Convenciones

- **Stack:** Expo SDK 57, React Native 0.86, TypeScript 6, expo-router, TanStack Query,
  zod, Supabase.
- **Idioma:** español en UI/copy, inglés en código y commits.
- **Archivos:** `kebab-case.tsx`; componentes `PascalCase`; hooks `useCamelCase`.
- **Commits:** convencionales (`feat:`, `fix:`, `chore:`, `docs:`).
- **Verificación:** `make verify` (lint + typecheck + limits). Hook PostToolUse rechaza
  archivos que rompen techos en el mismo turno.
- **Comando `/tarea N`:** lee criterios y diseño antes de codear, `make verify` al
  terminar.
