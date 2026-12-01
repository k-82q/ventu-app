# Log de commits — Carlos Rueda

92 commits propios (sin merges), del más antiguo al más reciente.

| Fecha | Repositorio | Commit | Mensaje |
|---|---|---|---|
| 2026-08-16 | ventu-web | `0ff56f0` | Initial commit |
| 2026-08-16 | ventu-web | `c9891f7` | Commit inicial |
| 2026-08-16 | ventu-web | `ceecc52` | GitIgnore |
| 2026-09-13 | ventu-app | `a5f7e89` | Commit inicial (Scaffold App Mobil Ventu) |
| 2026-09-26 | ventu-app | `3768f74` | feat: add Supabase client with SecureStore session storage (OBS-23 task 1) |
| 2026-09-26 | ventu-app | `a29bc93` | chore: add verify tooling and fix baseline lint/limit violations |
| 2026-09-26 | ventu-app | `fa21a02` | docs: add Kiro specs, steering and project guide |
| 2026-09-27 | ventu-app | `11ddd12` | feat: complete OBS-23 auth + SecureStore (tasks 2-6) and DB migrations |
| 2026-09-27 | ventu-app | `6957f8b` | feat: replace catalog mocks with real Supabase queries (OBS-31) |
| 2026-09-27 | ventu-app | `980c679` | feat: connect booking mutations to Edge Functions (OBS-32) |
| 2026-09-27 | ventu-app | `b95d9d6` | feat: migrate all reads from mocks to Supabase + fix RLS profiles |
| 2026-09-27 | ventu-app | `bc372b1` | docs: update GUIA_DESARROLLO.md — OBS-23 and OBS-31 done, reflect current state |
| 2026-09-27 | ventu-web | `0dd2bcb` | feat(auth): complete phase 1 auth and roles flows |
| 2026-09-27 | ventu-web | `2855232` | feat: implement booking-create and booking-transition Edge Functions |
| 2026-09-27 | ventu-web | `6ff7a0a` | feat(ui): adopt Ventu design system components across the web app |
| 2026-09-27 | ventu-web | `7f8cd8e` | refactor: migrate web from HogarListo (COP) to Ventu canonical schema (CLP) |
| 2026-09-27 | ventu-web | `ab0ee1f` | feat(catalog): implement phase 2 public catalog |
| 2026-09-27 | ventu-web | `d848095` | ci: simplify CI to web-only (schema lives in VentuAPP) |
| 2026-09-27 | ventu-web | `dd03d3c` | feat(ui): migrate design system to canonical Ventu tokens |
| 2026-09-27 | ventu-web | `e177bd8` | fix(ci): remove unused rls-private-test bucket referencing missing storage-test dir |
| 2026-10-10 | ventu-app | `4031863` | feat: let maestros manage services, availability, and bank details |
| 2026-10-10 | ventu-app | `509c87c` | docs: record yesterday's progress and known gaps in CHANGELOG/GUIA_DESARROLLO.md |
| 2026-10-10 | ventu-app | `8c554c2` | feat: wire maestro self-service and address/search modules into query hooks |
| 2026-10-10 | ventu-app | `af72ff1` | fix: break infinite recursion in profiles_update_own RLS policy |
| 2026-10-10 | ventu-app | `bb2ef92` | feat: let clients add addresses, pick a comuna, and search Explorar |
| 2026-10-10 | ventu-app | `dbbe5ad` | feat: add API modules for maestro self-service, addresses, comuna and search |
| 2026-10-10 | ventu-app | `ffe0802` | feat: give maestro agenda real call and status-transition actions |
| 2026-10-11 | ventu-app | `5054b5a` | fix: wire real day filtering in agenda and full address CRUD |
| 2026-10-12 | ventu-app | `15831f0` | feat: support case state machine, payout hold, and service confirmations |
| 2026-10-12 | ventu-app | `1bb58bd` | feat(OBS-55): payment-checkout, single-merchant checkout |
| 2026-10-12 | ventu-app | `3b6d53a` | feat(OBS-58/59/60): payment-webhook signature, dedup, convergence |
| 2026-10-12 | ventu-app | `7d856d1` | feat: add reconciled payments ledger schema (OBS-50) |
| 2026-10-12 | ventu-app | `acdf356` | fix: reconcile service_confirmations schema, complete OBS-62/67 OTP backend |
| 2026-10-12 | ventu-app | `b1d07ad` | test(OBS-54): add missing pgTAP, confirm scope already satisfied |
| 2026-10-12 | ventu-app | `b34d081` | fix(OBS-52): drop column default before changing case_status's type |
| 2026-10-12 | ventu-web | `2aa6743` | docs: propose ADR-002, merchant-of-record payment model |
| 2026-10-17 | ventu-app | `16dc22b` | fix(OBS-67): confirm_service_completion no pierde failed_attempts |
| 2026-10-17 | ventu-app | `cb54a19` | fix(OBS-51): permite resolver payment_id en un evento en cuarentena |
| 2026-10-17 | ventu-app | `fb77b8b` | fix(OBS-55): payment-checkout no duplica la orden al PSP en reintentos |
| 2026-10-18 | ventu-app | `62b3d79` | feat(OBS-56): pagar desde el móvil con Webpay |
| 2026-10-18 | ventu-app | `6a06d7e` | feat(OBS-96): alta con consentimiento legal versionado server-side |
| 2026-10-18 | ventu-app | `a78611a` | docs: quitar entrada de CHANGELOG obsoleta tras la reescritura a Webpay |
| 2026-10-18 | ventu-app | `c1cc7a2` | feat(OBS-56): puente webpay-return entre Transbank y el deep link móvil |
| 2026-10-18 | ventu-web | `51ac91e` | fix(OBS-96): corrige is_admin() sin argumento en legal_documents |
| 2026-10-19 | ventu-app | `094f975` | chore: sync 5 migrations from Capstone that are already applied remote |
| 2026-10-19 | ventu-app | `2273799` | fix(OBS-76): payment-reconcile leía columnas de payments que ya no existen |
| 2026-10-19 | ventu-app | `2a7f6b1` | feat(OBS-41): gatear acciones de solicitudes por permiso remoto |
| 2026-10-19 | ventu-app | `4041c52` | test(OBS-78): chaos de eventos de pago fuera de orden |
| 2026-10-19 | ventu-app | `b064377` | fix(ci): install npm deps before deno test in payment-financial-tests |
| 2026-10-19 | ventu-app | `bb3c0e7` | fix(OBS-33): el push de outbox no mandaba deeplink en data |
| 2026-10-19 | ventu-app | `cf6ae3d` | feat(OBS-42): registrar token push y abrir deep link al tocarlo |
| 2026-10-19 | ventu-app | `d1862d9` | feat(OBS-85): onboarding y netos reales del maestro |
| 2026-10-19 | ventu-app | `daba655` | feat(OBS-76): conciliar pagos locales contra Webpay |
| 2026-10-19 | ventu-app | `ed4d7f6` | chore: update deno.lock after running the edge function test suite |
| 2026-10-19 | ventu-app | `fb735be` | chore(OBS-76): evitar colisión de timestamp de migración con OBS-77 |
| 2026-10-21 | ventu-app | `485b845` | ci(OBS-63): run support-case tests on CI |
| 2026-11-01 | ventu-app | `0170323` | feat(account): edit name and phone in personal data |
| 2026-11-01 | ventu-app | `81a3abc` | fix: never commit a Webpay return with outcome=aborted |
| 2026-11-01 | ventu-app | `c01e8b9` | feat(mobile): cancel booking sheet via booking-cancel (M5) |
| 2026-11-01 | ventu-app | `d620875` | fix(api): resolve null instead of undefined on missing maybeSingle rows |
| 2026-11-01 | ventu-app | `da11f51` | feat(account): show published legal documents in-app |
| 2026-11-01 | ventu-app | `f2be1ed` | feat(account): persist notification preferences |
| 2026-11-01 | ventu-web | `6bc8ab1` | docs: accept ADR-002 with Webpay Plus as the charging PSP |
| 2026-11-03 | ventu-app | `12810e9` | test: use unique booking ids in checkout abort fixtures |
| 2026-11-03 | ventu-app | `2b9d4a8` | fix: recover Webpay refunds left unknown on AUTHORIZED payments |
| 2026-11-03 | ventu-app | `8334270` | fix: fail aborted Webpay checkouts instead of returning 500 |
| 2026-11-05 | ventu-app | `be610f2` | fix: restrict authenticated UPDATE on profiles to editable columns |
| 2026-11-06 | ventu-app | `6e7c873` | chore: add Webpay sandbox script for staging checkout tests |
| 2026-11-06 | ventu-app | `749d930` | fix: hide legal document drafts from anon and non-admin users |
| 2026-11-06 | ventu-app | `77df443` | fix: validate signup consent against the current version per legal slug |
| 2026-11-06 | ventu-app | `797d419` | fix: keep failed Webpay payments from reopening on a late INITIALIZED |
| 2026-11-06 | ventu-app | `81977de` | fix: list only the current version per legal slug in the app |
| 2026-11-09 | ventu-app | `222e3ae` | docs(OBS-89): plan y decisiones del E2E móvil (PO-06: Maestro) |
| 2026-11-09 | ventu-app | `95816bf` | chore(OBS-88): EAS build config y plan de hardening |
| 2026-11-09 | ventu-app | `d062268` | docs: añadir sección Forma de trabajo a GUIA_DESARROLLO.md |
| 2026-11-15 | ventu-app | `05e0666` | feat(mobile): show submitted review as a card with status badge |
| 2026-11-15 | ventu-app | `2e180a0` | feat(mobile): reseña del cliente tras una contratación completada |
| 2026-11-15 | ventu-app | `9061ebf` | feat(mobile): sign-out button on maestro profile with error recovery |
| 2026-11-15 | ventu-app | `95b8369` | feat(mobile): custody seal and hero + sheet layout on auth screens |
| 2026-11-15 | ventu-web | `41445d8` | fix(web): show mapped storage error when avatar upload fails |
| 2026-11-15 | ventu-web | `5b9a1e1` | fix(web): use design system primitives in provider bank account form |
| 2026-11-16 | ventu-app | `27f6ef8` | feat: add account security row to change password with email code |
| 2026-11-16 | ventu-app | `3d59a7f` | fix: remove backend jargon from user-facing copy |
| 2026-11-16 | ventu-app | `9df6527` | fix: raise delete and comuna touch targets to touchMin |
| 2026-11-16 | ventu-app | `9ff48d8` | fix: show withdraw funds as unavailable instead of a toast |
| 2026-11-16 | ventu-web | `1895748` | fix(web): make header and footer aware of session and role |
| 2026-11-16 | ventu-web | `383a379` | fix(web): make register consent label legible and accessible |
| 2026-11-16 | ventu-web | `57b4855` | fix(web): prevent home hero overflow on mobile |
| 2026-11-16 | ventu-web | `8dd9207` | feat(web): add provider layout with navigation and single content width |
| 2026-11-16 | ventu-web | `b0aca9d` | fix(web): keep dashboard bookings visible when support query fails |
| 2026-11-17 | ventu-app | `37ef06f` | test(mobile): stub @/lib/auth in notification prefs test |
| 2026-11-17 | ventu-app | `bdc0548` | test(mobile): read booking detail across its split components |
