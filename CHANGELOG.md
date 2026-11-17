# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Unreleased]

### Changed
- Login y registro (`AuthFormLayout`) pasan a un layout móvil «héroe + hoja»: banda
  superior en `primarySubtle` con el sello `ShieldCheck`, la marca «Ventu» y la línea
  «Tu pago queda en custodia hasta que el trabajo esté conforme.»; debajo, una hoja
  con esquinas `radius.expressive` que lleva título, formulario y enlace secundario.
  Todo dentro del scroll: en viewports bajos nada queda tapado.

### Added
- Fila «Seguridad» en el perfil del cliente y del maestro (`/cuenta/seguridad`):
  cambio de contraseña con código al correo (`reauthenticate()` y luego
  `updateUser({ password, nonce })`, sin pedir la actual) y cierre de las
  demás sesiones (`signOut({ scope: "others" })`). Nuevos `AuthFailure`
  `invalid_code`/`same_password`. Test en `scripts/account-security.test.mjs`.
  Supabase solo valida el código con «Secure password change» activo y
  sesión de más de 24 h (ver GUIA_DESARROLLO.md, Pendiente).
- Reseñas móviles · El cliente puede dejar una reseña (1–5 estrellas + comentario
  opcional) desde el detalle de una contratación completada (`ReviewSheet`). INSERT
  directo vía RLS `reviews_insert_client`; la validación real (completada, confirmada
  y única por reserva) la hace el trigger `validate_confirmed_review` (OBS-86). Si ya
  existe reseña, se muestra en vez del botón. Offline-gated y sin reintento, como las
  demás acciones. `src/api/reviews.ts`, `useBookingReview`/`useCreateReview`, lógica y
  copy en `src/features/booking/review.ts`, tests en `scripts/reviews.test.mjs`.

### Changed
- `reserva/[id]` se descompuso en `BookingDetailBody` y `ProviderOtpForm` (componentes
  propios) para bajar la pantalla del techo de 250 líneas al sumar la reseña.
- Reseña ya enviada (`ReviewDone`): pasa de alerta a `Card` con `StatusBadge`
  «Enviada», estrellas en `primary`/`mutedForeground` y «Sin comentario.» cuando
  el cliente no escribió nada.

### Fixed
- Cerrar sesión (cliente y maestro) ya no queda pegado en «Cerrando sesión…» si
  `signOut` falla: el botón se re-habilita y se muestra «No pudimos cerrar tu sesión /
  Revisa tu conexión e intenta de nuevo.». Lógica en `src/features/auth/sign-out.ts`
  (`runSignOut`), tests en `scripts/maestro-sign-out.test.mjs`.

### Added
- Perfil del maestro: botón «Cerrar sesión» (antes solo existía en el perfil del
  cliente). La caché de TanStack Query la vacía `useResetCacheOnSignOut`, igual que
  en el cliente.
- OBS-89 · Plan y decisiones del E2E móvil crítico (resuelve PO-06: **Maestro**;
  PSP determinista por **modo mock con env var**). Diseño del mock de pago,
  escenarios (auth/reserva/pago/OTP/soporte), cobertura de deep links/push,
  gate de CI y dependencias en `docs/mobile/obs-89-e2e-plan.md`. La suite se
  implementa tras los builds de OBS-88.
- OBS-88 · Config de EAS lista para builds de tienda: `eas.json` con perfiles
  `development`/`preview` (internos) y `production` (store, `autoIncrement`);
  `app.json` gana `owner: "ventu"`, `ios.bundleIdentifier` y `android.package`
  (`com.ventu.app`, provisional). Decisiones, pasos con cuenta pendientes
  (`eas init`, builds, credenciales de tienda) y checklist de hardening en
  `docs/mobile/obs-88-builds-hardening.md`.
- `scripts/webpay-sandbox.mjs`: herramienta manual de prueba del circuito
  Webpay contra **staging** (reservar, pagar con listener local de retorno,
  commit/status/refund). Aborta si la URL no es de staging; credenciales
  desde `.env.local`, nunca imprime tokens. `webpay-sandbox-return.mjs`
  decide el commit y tiene su test con `node --test`.

### Security
- `legal_documents`: los borradores ya no son legibles sin sesión ni por un
  usuario autenticado no admin. Se borran `legal_documents_select_anon` y
  `legal_documents_select_auth` (`using (true)`, permisivas) que anulaban el
  filtro de `legal_documents_select_published`; esa política sigue entregando
  los publicados a anon (registro, términos públicos de la web) y todo al admin.
  Test pgTAP `legal-documents-drafts.sql` en el workflow nuevo
  `legal-documents-tests.yml`.
- `profiles`: `authenticated` ya no tiene UPDATE de tabla completa; solo puede
  escribir `full_name`, `phone`, `avatar_url`, `default_comuna_id` y `rut`
  (grant por columna). `id`, `created_at`, `is_admin`, `is_provider` y
  `suspended_*` quedan fuera; `handle_new_user` y `admin_user_suspend` (security
  definer) no cambian. Una columna nueva en `profiles` no será escribible por
  `authenticated` hasta agregarla al grant. Control de `rut` = tarea aparte.

### Fixed
- Ingresos: «Retirar fondos» se muestra deshabilitado (`Button` con
  `disabled`, `accessibilityState`) con la línea «Por ahora las
  transferencias se coordinan manualmente.», en vez de parecer activo y
  responder con un toast. Los retiros siguen sin riel definido (OBS-98).
- Copy sin jerga técnica en la app: se quitan «backend» y «Onboarding» de
  textos visibles (agenda, perfil del maestro, firma de conformidad,
  detalle de reserva, tarjeta de pago retenido, habilitación para cobrar) y
  «visita(s) por liberar» pasa a singular/plural real en Ingresos
  (`scripts/earnings-held-note.test.mjs`).

- Áreas táctiles al mínimo de `layout.touchMin` (44 px) sin cambiar cómo se
  ven: botones de eliminar en direcciones, servicios y disponibilidad
  (medían 18×18; `hitSlop` no agranda la caja en web) y «Cambiar comuna» en
  la portada (30 px de alto).
- `auth-signup`: el consentimiento se valida contra la versión vigente de cada
  slug (mayor `publication_order`), no contra todas las publicadas. Con una
  segunda versión publicada de un documento, todo registro nuevo respondía 409
  `LEGAL_VERSION_STALE`. Aceptar una versión anterior sigue dando 409.
- Registro y Cuenta › Documentos: `getPublishedLegalDocuments` devuelve una
  sola versión por slug (la de mayor `publication_order`), ordenada por slug.
  Antes listaba todas las publicadas y el registro enviaba ambas versiones, lo
  que también terminaba en 409.

- Un pago `failed` ya no vuelve a `pending` por un INITIALIZED tardío de
  Transbank en commit/status (reserva D); `failed → paid` sigue permitido.
- Reembolsos Webpay que Transbank aplicaba pero quedaban `unknown`: la llamada
  de reembolso espera hasta 30 s (en sandbox tardó ~12 s y se cortaba a los
  10 s; commit/status siguen en 10 s), y `claim_payment_refund` toma
  `gross_amount` como balance previo cuando el estado es `AUTHORIZED` sin
  balance, también al recuperar uno `unknown`. `recover` sigue fallando cerrado
  si el balance real de Transbank no cuadra; el pago parcial sigue `paid`.

- Checkout Webpay abandonado: el 422 de Transbank «invalid finished state:
  aborted» al confirmar ya no responde 500; `payment-checkout` registra
  `abort` (solo `pending` → `failed`, idempotente) y responde 200 `failed`, así
  la reserva vuelve a `not_started` y admite un pago nuevo. La app muestra «No
  completaste el pago» cuando el commit no termina en `paid` (también cubre el
  rechazo de tarjeta).

- `getBooking`, `getProvider`, `getProviderProfile` y `getCategoryBySlug`
  devuelven `null` (no `undefined`) cuando `maybeSingle()` no encuentra fila:
  TanStack Query v5 rechazaba `undefined` y la query quedaba en error.

- OBS-84 · Preparación de liberación idempotente y auditada reutilizando las
  intenciones de OBS-75; valida confirmación, pago, obligación, proveedor y
  holds, pero permanece fail-closed sin PSP de transferencias y no mueve dinero.

### Added
- M3 · `cuenta/datos-personales` permite editar nombre y móvil (zod con
  `features/booking/phone.ts`, móvil guardado en E.164) vía
  `profiles_update_own`; RUT y correo siguen de solo lectura.
- M1 · Preferencias de notificación persistentes: upsert en `notification_prefs`
  (PK `profile_id,key`) con update optimista, rollback y toast si falla.
- M2 · `cuenta/documentos` muestra los documentos legales publicados
  (`getPublishedLegalDocuments`) y abre su texto en `LegalDocumentSheet`, con
  estados de carga, vacío y error. Se quitan las filas fijas con toast.
- M5 · Hoja móvil para cancelar una reserva (cliente o maestro) vía
  `booking-cancel`: motivo 1–500, una `Idempotency-Key` por intento (se
  mantiene en el reintento manual y se regenera si cambia el motivo),
  bloqueada offline como OBS-70 y sin reintento automático. Muestra solo el
  `paymentStatus` del backend (sin calcular montos) y no promete reembolsos en
  `refund_pending`; `CANCELLATION_REQUIRES_SUPPORT` deriva a Soporte. Tests en
  `scripts/booking-cancel.test.mjs`.
- OBS-74 · Moderación server-side: suspensión/reactivación manual de clientes y proveedores, protección de cuentas administrativas, activación de servicios con evidencia privada validada, auditoría append-only, idempotencia y bloqueo RLS de mutaciones de usuarios suspendidos.
- OBS-86 · Validación server-side de reseñas: exige cliente y proveedor reales,
  reserva completada y confirmación `confirmed`, conserva la unicidad por
  reserva, actualiza el rating existente y bloquea mutaciones directas de
  clientes.
- OBS-68 · Comando backend de cancelación participante, con política de
  reembolso versionada fail-closed, lock de booking, idempotencia, auditoría y
  creación durable de intención `payment_refunds`; el ejecutor administrativo
  procesa intenciones existentes con claim atómico y la reconciliación mantiene
  `refund_pending` hasta confirmar el resultado financiero. No ejecuta
  operaciones PSP desde la cancelación.
- OBS-83 · Productores administrativos de solo lectura para pagos paginados,
  auditoría de pagos/reembolsos/resoluciones y evidencias de casos mediante
  URLs firmadas de corta duración. Todos verifican JWT + `profiles.is_admin`
  y omiten datos privados del PSP.
- OBS-70 · Borrador acotado por usuario para el formulario real de servicios
  (`categoryId` y `warrantyMonths`), con limpieza al cambiar de cuenta o
  publicar; pagos, OTP y soporte verifican conexión antes de enviar y mantienen
  reintento únicamente explícito.
- OBS-81 · Confirmación de término del cliente protegida contra consultas OTP
  en segundo plano, con limpieza en memoria, recuperación manual del código,
  guardas offline y resultado de soporte basado en `payoutHold`.
- OBS-75 · Intención de desembolso manual protegida por hold, lock de agregado
  booking, autorización administrativa, idempotencia y auditoría. No llama a
  un PSP de transferencias; la integración automática queda fail-closed. La
  revisión final normaliza todos los comandos a `booking → idempotencia → fila`,
  sincroniza `resolve_support_case`, evita duplicados de payout/auditoría y
  oculta errores SQL internos en el endpoint. CI Linux ejecuta la suite Deno y
  pgTAP de OBS-75.
- OBS-61 · Intentos de reembolso Webpay durables, idempotentes y administrados:
  monto máximo calculado en DB, lock de concurrencia, total/parcial, resultado
  desconocido con recuperación por `status`, auditoría append-only y adaptador
  de payout fail-closed sin proveedor externo configurado. CP-02/03/04 quedan
  documentados como propuestas pendientes de aprobación comercial.
- OBS-69 · Código OTP del proveedor en móvil: pegado/autocompletado de seis
  dígitos, confirmación remota sin reintentos ni procesamiento offline y
  derivación a soporte cuando el backend bloquea el código.
- OBS-65 · Seguimiento móvil de casos de soporte con acceso autorizado, timeline,
  refresco al volver a primer plano y evidencias privadas mediante selección
  JIT, staging idempotente y URLs firmadas de OBS-63.
- OBS-63 · Productor `support-case-command` para abrir casos de soporte con
  staging privado de evidencias, creación atómica, `payout_hold`, adjuntos,
  auditoría/outbox, autorización, idempotencia, rollback y concurrencia.
  Nuevo workflow de CI `support-case-tests` que corre los tests Deno
  (`support-case-create`, `cleanup-case-evidence`) y el pgTAP
  `obs63-support-case.sql` en PR y en push a master.
- OBS-78 · Caos de pagos: eventos fuera de orden. Nueva suite
  `supabase/functions/tests/payment-webhook-ordering.test.ts` que genera
  TODAS las permutaciones de llegada de un set de eventos y asserta que el
  estado del pago converge al mismo valor correcto sin importar el orden, que
  ninguna transición degrada el rango del ciclo de vida, y que un evento
  terminal (reembolso) gana sobre cualquier orden. Complementa los casos a mano
  que ya cubrían la convergencia del webhook (`payment-webhook.test.ts`) y la
  del commit a nivel DB (`supabase/tests/payment-checkout.sql`). Los fakes en
  memoria del webhook se extrajeron a `payment-webhook-fakes.ts` para
  compartirlos entre ambas suites sin duplicar. El nuevo archivo se agregó al
  job de CI `payment-financial-tests`.
- OBS-43 · Plantillas transaccionales es-CL con deep links `/reserva/{uuid}`
  validados. El OTP de `service_confirmation.requested` queda únicamente en
  la notificación in-app del cliente; email y push usan payloads genéricos sin
  secreto. La migración aditiva añade redacción service-role idempotente al
  vencer o invalidarse una confirmación, preservando auditoría, dedupe y estado;
  el outbox worker la invoca antes de reclamar eventos. `isEmittableTemplate`
  agrega `payment_reconciliation.divergence` (OBS-76) a su lista blanca — ese
  template sí tiene productor real, a diferencia de `booking.reminder`/
  `payment.*`/`support.*`, que quedan preparados pero sin emitirse todavía.
- OBS-85 (parcial) · Vista real de habilitación para cobrar y netos del
  maestro — `getEarnings()` deja de ser stub. `src/api/maestro-earnings.ts`
  lee `bookings`/`payments` del proveedor (RLS ya lo permitía) y usa
  `provider_net` (OBS-50, ya restados `platform_fee`/`processor_fee`) para
  "lo que efectivamente le corresponde" — nunca `gross_amount`.
  `src/api/maestro-onboarding.ts` lee `provider_profiles.onboarding_status`/
  `payout_ready` + si ya existe `provider_bank_accounts`. Nuevo
  `ProviderOnboardingCard` (`src/components/`) en `ingresos.tsx`: muestra
  el estado real y, si falta, enlaza a `datos-bancarios`. **Fuera de esta
  historia a propósito:** el botón "Retirar fondos" no ejecuta nada —
  mismo patrón que el stub de Webpay en `metodos-pago.tsx` — porque no
  existe Edge Function de payout ni está resuelta la decisión del PSP para
  retiros (subtarea "Apertura de flujo seguro" de OBS-85, queda para
  cuando eso avance). Verificado en vivo contra Supabase real
  (`proveedor1@ejemplo.test`): la tarjeta de habilitación y los montos
  cargan sin error de consola.
- OBS-76 · `payment-reconcile`: job diario que concilia los pagos locales
  contra Webpay y alerta divergencias, sin ajustar saldos. Nuevas tablas
  `reconciliation_reports`/`reconciliation_items` (RLS solo lectura para
  `profiles.is_admin`, escritura únicamente por `service_role`). El job
  compara cada `payments` del período (monto y si ambos lados están de
  acuerdo en que está autorizado) contra `webpayClient.status(token)` —
  movido a `supabase/functions/_shared/webpay-client.ts` para que
  `payment-checkout` y este job compartan el mismo cliente. Si hay
  divergencias, encola una alerta por email (outbox existente, nuevo
  `template_key` `payment_reconciliation.divergence`) a cada admin.
  Detalle de decisiones (qué cuenta como "autorizado" en Webpay, por qué
  solo email, por qué no hay dedupe entre corridas) en
  `docs/backend/obs-76-payment-reconcile.md`. Autenticado con un token de
  worker estático, mismo patrón que `outbox-worker` (OBS-33) — sin
  desplegar ni programar el cron en este cambio.
- OBS-42 · Registro, rotación y revocación del token de push, y deep link
  al tocar una notificación. `src/lib/push-notifications.ts`: pide permiso
  si falta, obtiene el token de Expo (`getExpoPushTokenAsync`) y lo
  guarda en `device_push_tokens` (`upsert` por `expo_token`, que es
  `unique`); `addTokenRotationListener` vuelve a pedir el token cuando el
  SDK avisa que rotó, en vez de asumir la forma del payload nativo del
  callback. `src/lib/push-deeplinks.ts`: escucha el tap de una
  notificación (app abierta o en segundo plano) y la recuperación del
  tap que abrió la app desde cerrada (`getLastNotificationResponseAsync`,
  con `clearLastNotificationResponseAsync` después para no repetir la
  navegación en el próximo arranque) — ambos solo leen `data.deeplink`,
  nunca el texto del push. `use-push-registration.ts`
  (`src/features/push/`), conectado en `_layout.tsx`: registra el token
  al iniciar sesión, invalida toda la caché de TanStack Query al abrir un
  deep link (la pantalla de destino reconsulta el backend, no confía en
  el push) y navega con `router.push`. `src/lib/auth.ts#signOut` revoca
  el token ANTES de cerrar sesión — después ya no hay JWT para pasar la
  RLS del `delete`. Dependencia nueva: `expo-notifications`
  (`npx expo install`, versión resuelta por el SDK). Nuevo plugin
  `expo-notifications` en `app.json`.
  **Sin probar en vivo:** falta `extra.eas.projectId` en `app.json`
  (requiere vincular el proyecto a una cuenta/org de Expo, `eas init` —
  decisión de cuenta, no de código); sin eso el registro se omite en
  silencio. Además Expo Go no recibe push remotos desde el SDK 53 — hace
  falta un development build para probar esto de punta a punta.
- OBS-41 · Solicitudes del maestro gatean sus acciones por lo que el
  backend permite ahora mismo, en vez de mostrar Aceptar/Rechazar siempre.
  Nuevo `getBookingPermissions` (`src/api/booking-permissions.ts`) invoca
  la Edge Function `booking-permissions` (OBS-97, ya desplegada) por lote
  de IDs de reserva; `useBookingPermissions` (`src/features/maestro/
  queries.ts`) la consulta con las solicitudes visibles. `solicitudes.tsx`
  se extrajo a `SolicitudCard` (`src/components/`), que solo renderiza el
  botón cuya transición está en `allowedTransitions` y muestra un estado
  explícito mientras carga o si ninguna acción está disponible. Conflicto
  (409 `BOOKING_STATE_CONFLICT`/`INVALID_TRANSITION`): `useRespondJobRequest`
  ahora invalida `job-requests`/`maestro-visits`/`booking-permissions`
  también en `onError`, así la pantalla refresca al estado real en vez de
  quedarse mostrando una acción que el backend ya rechazó; el error se
  muestra con el mismo patrón de toast que `agenda.tsx`. **Fuera de esta
  PR:** el deep link de push al abrir una solicitud nueva (subtarea de
  OBS-41) depende de OBS-42 (registro de `device_push_tokens`), que sigue
  sin empezar — se integra cuando OBS-42 aterrice.
- OBS-96 · Alta con consentimiento legal versionado registrado server-side.
  Edge Function `auth-signup`: valida que cada `{slug, version}` aceptado
  siga siendo la publicación vigente de `legal_documents` (rechaza con
  `LEGAL_VERSION_STALE` si cambió o está incompleto), crea la cuenta vía
  `auth.signUp()` (mismo comportamiento de "revisa tu correo" / no
  enumeración de usuarios que ya existía) y recién ahí registra una
  aceptación por documento con el `user_id` recién creado — nunca acepta
  `user_id`, `document_hash` ni `accepted_at` del cliente. Nueva RPC
  `record_legal_acceptance_for_signup` (solo `service_role`): variante de
  `record_legal_acceptance` (Capstone, OBS-48) que recibe el actor
  explícito en vez de derivarlo de `auth.uid()`, porque durante el alta
  todavía no existe sesión. Móvil: `register.tsx` lee los documentos
  publicados (`legal_documents`, RLS permite `anon`), muestra un switch +
  texto completo por documento (`LegalConsentList`/`LegalDocumentSheet`) y
  no habilita "Crear cuenta" hasta aceptar todos; `src/lib/auth.ts#signUp`
  pasa de llamar `supabase.auth.signUp()` directo a invocar `auth-signup`.
  Verificado en vivo contra Supabase real: el query de documentos
  publicados resuelve correctamente (confirmado en consola, `status:
  success`); hoy devuelve una lista vacía porque ningún documento legal
  está publicado todavía en la base compartida — paso previo pendiente,
  de contenido/producto, no de código.
- OBS-56 · Pantalla de pago en `reserva/[id].tsx`: botón "Pagar" visible
  cuando `paymentStatus === 'not_started'` y la reserva está en
  `requested`/`accepted`. `useCheckoutFlow`
  (`src/features/booking/use-checkout-flow.ts`) inicia el checkout
  (`startCheckout`), abre la página de Webpay con
  `WebBrowser.openAuthSessionAsync` hacia el deep link
  (`Linking.createURL('pago/retorno')`, resuelve a `ventuapp://pago/retorno`
  por el `scheme` de `app.json`) y, al volver, confirma el `token` contra
  el backend (`commitCheckout`, `action: "commit"`) — volver del navegador
  nunca es por sí solo una confirmación de pago (R-02). Verificado en vivo
  contra Supabase real: el flujo corre sin CORS ni errores hasta la llamada
  al PSP, que falla con `401 Not Authorized` porque las credenciales de
  Transbank configuradas no son válidas — pendiente de credenciales reales,
  no es un bug de la app.
- OBS-56 · Edge Function pública `webpay-return`: puente entre el retorno
  server-to-server de Transbank (`POST token_ws`/`TBK_TOKEN` al
  `return_url`) y el deep link de la app — un scheme no puede recibir ese
  POST externo, así que esta función responde con un `302` al scheme
  (`WEBPAY_APP_RETURN_URL`) que `WebBrowser.openAuthSessionAsync` sí
  intercepta. Nunca confirma el pago, solo reenvía el token; el cliente
  sigue llamando `payment-checkout` con `action: "commit"` para que el
  backend valide. `WEBPAY_RETURN_URL` de `payment-checkout` debe apuntar a
  esta función, no al deep link directo — ver
  `supabase/functions/webpay-return/README.md`.
- OBS-97 · Permisos remotos de reservas por lote con RPC actor-scoped y Edge
  Function `booking-permissions`; conserva la transición atómica OBS-30.
- OBS-54 · El alcance revisado por ADR-002 (merchant of record + payout
  interno, comentario de Carlos en Jira del 2026-10-12) ya estaba
  completo: `provider_bank_accounts` y `provider_profiles.payout_ready`
  se construyeron en un sprint anterior (`20261009000100_provider_bank_accounts.sql`,
  `src/api/maestro-bank.ts`, `src/app/(app)/maestro/datos-bancarios.tsx`) y
  no existe ni existió `provider_payment_accounts`/OAuth con el PSP, que
  es justamente lo que el ADR elimina del criterio original. Solo
  faltaba la prueba pgTAP de ese flujo —
  `supabase/tests/provider-bank-accounts.sql`: aislamiento RLS
  (select/insert/update own, outsider bloqueado, admin puede leer) y
  verificación de que no hay columnas de tarjeta/token de PSP.
- OBS-55 · Edge Function `payment-checkout`: inicia el cobro de una reserva
  (ADR-002, comercio único — Ventu es el único merchant frente al PSP, sin
  Split 1:1 ni OAuth de vendedor). El monto nunca se acepta del cliente: la
  RPC `create_payment_checkout` (`security definer`) lo calcula desde
  `services.price_clp` vía join con la reserva, bajo el mismo patrón de
  idempotencia y lock de fila que `transition_booking` (OBS-30) y
  `confirm_service_completion` (OBS-67). Rechaza con código claro una
  reserva no elegible (`BOOKING_NOT_PAYABLE`, estado distinto de
  `requested`/`accepted`) o ya con pago iniciado (`PAYMENT_ALREADY_STARTED`,
  `payment_status` distinto de `not_started`), y registra la fila en
  `payments` (OBS-50) en `status = 'pending'` antes de tocar el PSP. El
  cliente del PSP vive detrás de una interfaz inyectable
  (`payment-checkout/psp-client.ts`, `createOrder/commit/status`) y usa solo
  credenciales de integración/producción en variables de entorno. La RPC
  reserva un `buy_order` determinista antes de la red: una segunda solicitud
  nunca inicia otra orden y los fallos inciertos quedan para reconciliación —
  `20261012110000_obs55_payment_checkout.sql`,
  `20261018223326_obs55_webpay_checkout_claim.sql`,
  `supabase/functions/payment-checkout/`,
  `supabase/functions/tests/payment-checkout.test.ts`.
- OBS-58 + OBS-59 + OBS-60 · Edge Function `payment-webhook`: valida la
  notificación del PSP en tres capas sobre la misma función. Firma (OBS-58):
  HMAC-SHA256 sobre el cuerpo crudo (`t=<unix>,v1=<hex>`, nunca sobre el JSON
  reparseado), tolerancia de 5 min configurable
  (`PAYMENT_WEBHOOK_TOLERANCE_SECONDS`) y secreto solo en
  `PAYMENT_WEBHOOK_SECRET`; firma inválida o ausente nunca llega a tocar la
  base. Dedupe (OBS-59): inserta en `payment_events` (OBS-51) por
  `external_event_id`; un evento ya resuelto (`applied`/`duplicate`/
  `ignored_stale`) responde 200 sin repetir efectos, uno sin resolver se
  reintenta. Convergencia (OBS-60): `payments.status` avanza con un reductor
  puro y determinista (rango de ciclo de vida + estados terminales que
  siempre ganan) aplicado con CAS optimista sobre `payments` — un evento más
  antiguo nunca degrada el estado y uno que llega tarde lo corrige solo, en
  cualquier orden de llegada. Cada cambio de estado deja un
  `payment_audit_events` (nueva tabla, append-only, mismo estilo que
  `payment_events`/`service_confirmations`). ADR-002 (merchant of record): el
  webhook solo confirma el pago del cliente hacia Ventu, nunca escribe
  `release_pending`/`released` (eso es el flujo OTP, R-04) ni dispara payout
  (OBS-84). `20261012100400_obs58_59_60_payment_webhook.sql`,
  `supabase/functions/payment-webhook/`,
  `supabase/functions/tests/payment-webhook.test.ts`. Pendiente: sin
  Supabase CLI/Docker en este entorno no se pudo correr `make test-db`, así
  que la migración no tiene su pgTAP (`supabase/tests/payment-webhook.sql`)
  — queda para una pasada posterior.
- OBS-52 · `support_cases` gana una máquina de estados más fina (`open →
  awaiting_user | awaiting_provider | under_review → resolved → closed`,
  antes un único `in_review`) y `payout_hold` (lo consumirá otra historia
  para frenar la liberación de custodia; aquí solo se modela). RLS ya
  cubría participantes del booking; se agrega el rol soporte/admin
  (`is_admin()`, ya existente) para leer y mutar cualquier caso. Evoluciona
  las tablas ya desplegadas y compartidas con la web (`support_cases`,
  `case_messages`, `case_attachments`) en vez de crear tablas nuevas —
  `20261012100000_obs52_support_case_states.sql`, prueba pgTAP de
  aislamiento y de la máquina de estados en
  `supabase/tests/support-cases.sql`.
- OBS-53 · Tabla `service_confirmations`: ciclo de vida del código de
  conformidad que libera la custodia (`pending → confirmed | expired |
  locked`, append-only — ni siquiera `service_role` puede borrar una fila,
  solo mutar `status`/`failed_attempts`). Reemplaza a `completion_codes`,
  un scaffold del esquema original sin ninguna Edge Function que lo usara
  y cuya RLS exponía el hash al proveedor. El código se guarda solo como
  `code_hash` (R-01, sin columna de sal separada: el pepper vive en la
  Edge Function); un índice único parcial garantiza como mucho una
  confirmación `pending` por reserva; la escritura es exclusiva de
  `service_role` y ni el hash ni el resto de la fila son legibles por
  `authenticated` (mismo patrón que `payment_events`) —
  `20261012100100_obs53_service_confirmations.sql`,
  `supabase/tests/service-confirmations.sql`.
- OBS-62 + OBS-67 · Edge Functions `request-completion` y
  `confirm-completion`: el proveedor pide el código de término (CSPRNG,
  solo si el booking está `in_progress`), el cliente lo recibe por
  notificación (nueva plantilla `service_confirmation.requested` en el
  outbox de OBS-33) y lo valida con comparación en tiempo constante. Error
  genérico sin distinguir código incorrecto/expirado/bloqueado; 5 intentos
  fallidos bloquean (`status = 'locked'`) y marcan
  `bookings.confirmation_status = 'blocked_by_case'`. Dos RPC
  `security definer` (`request_service_confirmation`,
  `confirm_service_completion`) concentran la mutación bajo lock de fila,
  mismo patrón de idempotencia que `booking-transition` —
  `supabase/functions/request-completion/`,
  `supabase/functions/confirm-completion/`,
  `supabase/functions/confirmation-codes/crypto.ts`,
  `20261012100200_obs62_request_service_confirmation.sql`,
  `20261012100300_obs67_confirm_service_completion.sql`.
- OBS-50: ledger de `payments` reconciliable
  (`20261012000100_obs50_ledger_payments.sql`). `payments` ya existía desde
  0002_schema.sql con un solo `amount_clp`; se reforma (no se crea de nuevo)
  para que `gross_amount`, `platform_fee`, `processor_fee` y `provider_net`
  sean `bigint` CLP conciliables (`provider_net = gross_amount - platform_fee
  - processor_fee`, forzado con `check`), con unicidad por
  `(booking_id, idempotency_key)` y un enum nuevo `payment_ledger_status`
  (`not_started → … → released`, con salidas `failed`/`refunded`/`disputed`)
  distinto de `bookings.payment_status`. `buy_order`/`psp_token` se
  consolidan en un único `psp_reference` genérico — ADR-002 (merchant of
  record, sin Split): Ventu nunca maneja tokens de vendedor ni OAuth de
  terceros. La política de fila `payments_select_parts` ya existía
  (restringe a los participantes de la reserva) pero exponía la fila
  completa, incluido `raw` (payload crudo del PSP); ahora un `GRANT SELECT`
  por columnas (mismo patrón que `profiles`/`payment_events`) le da a
  `authenticated` solo los montos y el estado, nunca `psp_reference`,
  `idempotency_key`, `psp` ni `raw`. Test pgTAP en
  `supabase/tests/ledger-payments.sql`; se ajustó el fixture de
  `supabase/tests/payment-events.sql` (OBS-51), que insertaba en `payments`
  con la forma vieja (`amount_clp`).
- Direcciones del cliente: ahora se puede marcar una dirección existente como
  predeterminada y eliminarla, no solo agregar. Las políticas RLS
  `addresses_update_own`/`addresses_delete_own` ya existían sin usar.
  Nuevo `src/components/AddressRow.tsx`, `setDefaultAddress`/`deleteAddress`
  en `src/api/account.ts` y sus hooks en `features/catalog/queries.ts`.
- Explorar: búsqueda de maestros por oficio/nombre/servicio
  (`src/app/(app)/buscar.tsx`, `searchProviders`) y cambio real de comuna
  (`ComunaPickerSheet`, `profiles.default_comuna_id`, columna que ya existía
  sin usar). Los resultados por categoría (`category/[slug].tsx`) muestran la
  comuna real del cliente y suman un filtro «Solo en {comuna}». Nuevo
  `src/components/Chip.tsx` (antes vivía duplicado dentro de esa pantalla).
- Perfil del maestro: las tres filas pendientes quedan armadas sobre tablas
  que ya existían (`services`, `availability`, RLS `*_insert_own` ya
  presente) más una tabla nueva para datos bancarios —
  `src/app/(app)/maestro/{servicios,disponibilidad,datos-bancarios}.tsx`,
  `src/api/maestro-{services,availability,bank}.ts`, migración
  `20261009000100_provider_bank_accounts.sql`. Los datos bancarios no son
  dato de tarjeta (R-01) ni mutación financiera (R-02): solo quedan
  disponibles para que el equipo de pagos arme transferencias después: al
  guardarlos se marca `provider_profiles.payout_ready = true`.
- Fix de bloqueador descubierto al construir "cambiar comuna": la política
  `profiles_update_own` (0003_rls.sql) subconsultaba `profiles` directo en su
  `WITH CHECK`, lo que causaba «infinite recursion detected in policy for
  relation profiles» (42P17) en cualquier UPDATE de un usuario sobre su
  propio perfil — nunca se había ejercido desde que existe la política.
  Corregido con un helper `security definer` (`own_role_flags`, mismo patrón
  que `is_admin()`) en
  `20261009000200_fix_profiles_update_own_recursion.sql`.
- Fix de bloqueador descubierto al probar Explorar: el embed
  `provider_credentials` en `catalog-providers.ts` era ambiguo (la tabla
  tiene dos FK a `profiles`: `provider_id` y `verified_by`), así que
  `getProvidersByCategory`/`getProvider`/`getProviderProfile` fallaban con
  500 contra Supabase real — probablemente desde que se migró el catálogo en
  OBS-31, nadie lo había probado contra datos reales con un maestro
  acreditado. Corregido nombrando la columna del embed
  (`provider_credentials!provider_id(...)`).
- Se aplicó a la base compartida (antes solo local): la migración OBS-30
  (`20261008100000`, ya mergeada hacía días pero nunca desplegada — sin
  ella, iniciar ruta, marcar visita terminada, aceptar/rechazar solicitudes
  y firmar conformidad fallaban en producción) y las dos migraciones nuevas
  de esta entrada.
- Agenda del maestro: «Llamar» abre el marcador nativo con el móvil del
  cliente (RLS `profiles_select_booking_participant`, ya pensada para
  contacto); «Iniciar ruta» y «Llegué a la visita» pasan por
  `booking-transition` (`accepted→in_progress→completion_requested`) en vez
  de un toast. Nuevo `src/components/VisitCard.tsx` (saca la tarjeta de
  `agenda.tsx`) y `useStartVisit`/`useRequestVisitCompletion` en
  `features/maestro/queries.ts`.
- Direcciones del cliente: «Agregar dirección» abre una hoja con validación
  zod (`addressSchema`, `useAddressForm`, mismo patrón que login/registro)
  que inserta en `addresses` vía RLS (`addresses_insert_own`); no es
  mutación financiera, R-02 no aplica. El cliente elige si la nueva queda
  predeterminada (desmarca la anterior antes de insertar). Nuevo
  `src/components/AddAddressSheet.tsx`, `src/features/catalog/address.ts`,
  `src/features/catalog/use-address-form.ts` y `useCreateAddress`.
- Búsqueda de maestros (`buscar.tsx`) con debounce de 300ms
  (`useDebouncedValue`) para no consultar Supabase en cada tecla.
- OBS-34 · Disponibilidad canónica con zona IANA, duración de servicio y snapshot
  por reserva. PostgreSQL valida ventanas semanales y bookings con exclusiones GiST
  semiabiertas y seguras frente a carreras, resuelve DST de forma determinista y
  expone `get_provider_slots` sin datos privados para Web/App. El móvil deja de
  convertir horarios con la zona del dispositivo; incluye preflight no destructivo,
  contrato backend y pruebas pgTAP de solapamiento, concurrencia, RLS y DST chileno.
- OBS-51 · Tabla privada `payment_events` para deduplicar notificaciones de pago por
  `external_event_id`, guardar solo hash hexadecimal, registrar resultado y tiempos
  coherentes, y permitir únicamente actualizaciones de outcome desde `service_role`.
- OBS-30 · Comando canónico `booking-transition` con contrato `{ bookingId,
  expectedStatus, to }`, actor derivado del JWT, RPC restringido a `service_role`,
  CAS atómico por estado esperado, matriz explícita cliente/proveedor y un único
  `booking_events` por transición exitosa. Conflictos y transiciones inválidas
  llegan como 409 sin mutaciones parciales; incluye Edge Function, migración SQL y
  pruebas Deno/pgTAP de autorización, idempotencia y concurrencia.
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
- `auth-signup.test.ts` corre en `payment-financial-tests.yml`: es el workflow
  Deno más general (ya incluye `booking-cancel` y `admin-read-contracts`, que
  no son de pagos), con Deno fijado en 2.9.6 y ejecución en push a `master`.
  Los otros dos están acotados a soporte y moderación, y `mobile-validation`
  no tiene Deno. `m2-legal-documents.test.mjs` se suma a `mobile-validation.yml`.
- `(tabs)/index`, `booking/[providerId]` y `reserva/[id]` bajan del techo de 250 líneas:
  sus bloques pasan a componentes en `src/components/`, las etiquetas de estado a
  `features/booking/constants.ts` y la validación del móvil a `features/booking/phone.ts`.
- `ScreenHeader` acepta contenido bajo la fila del título; reserva y detalle lo reusan.
- `theme-preference` ya no importa SecureStore (P-13) y avisa en vez de tragar errores
  de almacenamiento (P-16).

### Fixed
- Checkout móvil · el retorno de Webpay con `outcome=aborted` (TBK_TOKEN o
  expiración sin token) ya no hace commit y muestra "No completaste el pago";
  solo `outcome=ok` con token confirma. Decisión extraída a `checkout-return.ts`
  con test en `scripts/checkout-return.test.mjs`.
- OBS-64 · Las resoluciones administrativas de incidencias ahora validan el
  catálogo y el rol, persisten motivo, operación financiera idempotente y
  auditoría, y mantienen abierto el caso mientras un refund no esté confirmado.
- OBS-76 · `payment-reconcile` (recién mergeado) quedó escrito contra el
  esquema viejo de `payments`: consultaba `psp_token`/`amount_clp`,
  columnas que OBS-50 (20261012000100, Sprint 4) ya había reemplazado por
  `psp_reference`/`gross_amount`, y comparaba el estado contra la cadena
  `AUTHORIZED` como si fuera el único estado "autorizado" de Webpay. Peor
  aún: `psp_reference` es nuestro buy_order, no el token real de Webpay —
  ese vive en `payments.raw->>'token'` (confirmado contra
  `record_payment_checkout_result`, 20261018235000, la única función de
  este repo que ya valida una respuesta real de `status()`/`commit()`).
  Con el esquema real, `payment-reconcile` habría fallado por columna
  inexistente en cuanto se configurara `RECONCILE_WORKER_TOKEN` — no
  causó incidente porque nunca llegó a correr contra la base real.
  Corregido: lee `raw->>'token'` para el token, `gross_amount` para el
  monto, y el vocabulario real de Webpay
  (`AUTHORIZED`/`CAPTURED`/`PARTIALLY_NULLIFIED` → "capturado"). Nueva
  migración (`20261019030000`) corrige también
  `reconciliation_items.local_status`, que había quedado tipado con el
  enum equivocado (`payment_status` de bookings en vez de
  `payment_ledger_status` de payments) — la tabla nació vacía, sin datos
  que migrar.
- OBS-33/OBS-42 · El worker del outbox (`outbox-worker/worker.ts`) armaba el
  payload de push con `data: { bookingId: ... }` y nunca incluía `deeplink` —
  el tap de una notificación no tenía con qué navegar, aunque la plantilla ya
  calculaba `template.deeplink` para el canal `in_app`. El cliente móvil
  (OBS-42) lee exactamente `data.deeplink`, así que sin este fix el AC "al
  tocar el push, la app abre la ruta correcta" no se podía cumplir con nada
  desplegado hoy. Ahora el push lleva `deeplink` además de `bookingId`
  (se conserva por compatibilidad). Test nuevo en
  `outbox-handler-push.test.ts` fija el contrato.
- OBS-67 · `confirm_service_completion` perdía `failed_attempts` en cada intento
  inválido/bloqueado: la función hacía el `UPDATE` y después `RAISE EXCEPTION`
  para avisar al Edge Function, y la excepción sin capturar revertía toda la
  transacción junto con ese `UPDATE` — el límite de 5 intentos de fuerza bruta
  del OTP no existía en la práctica. Los desenlaces de negocio
  (`confirmed`/`invalid`/`locked`) ahora se devuelven como datos
  (`status`/`error_code`) en vez de levantarse como excepción;
  `confirm-completion/index.ts` traduce esos datos a HTTP en vez de capturar un
  error. `RAISE` queda solo para errores sin estado que preservar
  (`BOOKING_NOT_FOUND`, `BOOKING_FORBIDDEN`, `CONFIRMATION_IDEMPOTENCY_MISMATCH`).
- OBS-51/58-60 · `payment_events_guard()` bloqueaba cualquier cambio a
  `payment_id`, incluso de `null` a un valor real — un evento que llegó
  `quarantined` (porque el pago todavía no existía) nunca podía resolverse en
  un reintento posterior, aunque el permiso de columna ya estaba concedido
  desde `20261012100400`. El trigger ahora solo bloquea cambiar un
  `payment_id` ya fijado; resolverlo desde `null` queda permitido.
- Agenda del maestro: el selector de día (Hoy/Mañana/Mié/Jue) era decorativo —
  cambiar de pestaña no filtraba nada y el título de sección
  ("Martes 9 de septiembre") estaba fijo en el código. Ahora `MaestroVisit`
  expone `scheduledAt` (`src/api/bookings-api.ts`), los 4 días se calculan
  desde la fecha real y las visitas se filtran por día seleccionado, con
  estado vacío ("Sin visitas este día") cuando no hay ninguna.
- Errores de lint de React Compiler: claves de idempotencia creadas en render
  (`Date.now()`/`Math.random()`), `setState` síncrono dentro de efectos (franja por
  defecto y preferencias de notificación) y lectura de ref en render en `toast`.
- Imports sin usar y orden de imports.
