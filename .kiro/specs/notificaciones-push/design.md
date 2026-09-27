# Design Document — Notificaciones push (OBS-42)

## Overview

Tres piezas, dos repos:

1. **Productor** (Capstone, Edge Functions): `booking-create` y `booking-transition` ya
   mutan `bookings`; se extienden para insertar en `notifications` y, condicionado a
   `notification_prefs`, en `outbox_events`.
2. **Drenador** (Capstone, Edge Function nueva `push-dispatch`): lee `outbox_events`
   pendientes, agrupa por lotes de 100 y llama a la Expo Push API. Se invoca por cron
   (fuera del código, paso MANUAL).
3. **Cliente** (VentuAPP): pide permiso, registra el Expo push token en
   `device_push_tokens`, escucha notificaciones (foreground/background), navega por
   deeplink, y expone el centro de notificaciones + preferencias.

3 decisiones gobiernan el diseño:

1. **La notificación in-app nunca depende del push.** Se escribe siempre en
   `notifications`; el push es un efecto adicional condicionado a preferencia y a que
   exista un token. Un usuario sin permiso de push ve igual su historial (R-08/R-09).
2. **El outbox es la única vía de envío.** Ninguna Edge Function llama directo a la Expo
   Push API al reaccionar a un evento — todas escriben en `outbox_events` y un único
   drenador (`push-dispatch`) hace el envío. Esto evita enviar dos veces si
   `booking-transition` reintenta por idempotencia, y aísla el rate-limit de Expo en un
   solo lugar.
3. **El registro de token es una escritura directa del cliente, no una Edge Function.**
   `device_push_tokens` no es una mutación financiera (P-02 no aplica): el cliente
   autenticado hace upsert directo protegido por RLS `..._insert_own` /
   `..._update_own`. Mantiene la regla "Edge Function solo si es financiero o requiere
   service-role" sin excepciones injustificadas.

---

## Architecture

### Vista de componentes

```mermaid
graph TB
    subgraph Capstone["Capstone · supabase/functions"]
        BC["booking-create"] --> N1["notifications INSERT"]
        BT["booking-transition"] --> N2["notifications INSERT"]
        N1 --> OB["outbox_events INSERT<br>(si pref habilitada)"]
        N2 --> OB
        CRON["cron externo (MANUAL)"] --> PD["push-dispatch"]
        PD --> OB
        PD --> DPT["device_push_tokens SELECT"]
        PD --> EXPO["Expo Push API"]
        PD -.token inválido.-> DPT
    end

    subgraph VentuAPP["VentuAPP · cliente"]
        LOGIN["login exitoso"] --> PERM["solicitar permiso<br>src/lib/push-notifications.ts"]
        PERM --> REG["upsert device_push_tokens"]
        EXPO -.push.-> OS["SO: notificación nativa<br>(background)"]
        EXPO -.push.-> LISTENER["addNotificationReceivedListener<br>(foreground)"]
        OS --> TAP["tap → deeplink"]
        LISTENER --> TOAST["toast in-app"]
        TAP --> ROUTER["expo-router push"]
        SIGNOUT["logout"] --> DEL["delete device_push_tokens<br>de este dispositivo"]
    end
```

### Flujo: reserva aceptada → push al cliente

1. Maestro acepta → `booking-transition({ to: 'accepted' })`.
2. La función actualiza `bookings.status`, inserta `booking_events` (ya existe), e
   inserta `notifications` (`profile_id = booking.client_id`, `kind = 'booking'`,
   `deeplink = '/reserva/' || booking.id`).
3. Lee `notification_prefs` del cliente para `key = 'booking'`. Si habilitado (o sin
   fila = default habilitado), inserta `outbox_events` (`type = 'push'`, payload con
   `profile_id`, `title`, `body`, `deeplink`).
4. `push-dispatch` (invocado por cron) lee la fila `pending`, busca tokens del cliente
   en `device_push_tokens`, llama a Expo Push API, marca `sent`.
5. El SO del dispositivo del cliente muestra la notificación nativa (app en background)
   o VentuAPP muestra un toast (app en foreground) vía el listener.
6. El cliente toca la notificación → `expo-router` navega a `/reserva/:id`.

### Rutas de terminación

| Terminación | Efecto observable |
|---|---|
| Push enviado, app en background | Notificación nativa del SO; tap navega al deeplink |
| Push enviado, app en foreground | Toast in-app (sistema `theme/toast.tsx` existente) |
| Preferencia deshabilitada | Notificación en el centro in-app, sin push |
| Sin token registrado (permiso denegado) | Notificación en el centro in-app, sin push, `outbox_events` en `skipped` |
| Token inválido (app desinstalada) | `push-dispatch` borra el token, marca `skipped`, no reintenta |
| Error transitorio de red hacia Expo | `attempts += 1`, reintento en la próxima corrida del cron |
| `deeplink` a ruta inexistente | Navega al tab principal (Requirement 5.3) |

---

## Components and Interfaces

### Capstone — `supabase/functions/_shared/notify.ts` (nuevo)

**Responsabilidad:** función compartida que inserta `notifications` + encola
`outbox_events` condicionado a preferencia. La usan `booking-create` y
`booking-transition` para no duplicar la lógica de Requirement 1–2.

```typescript
export async function notify(
  db: SupabaseClient,
  input: {
    profileId: string;
    kind: "booking" | "payment" | "system";
    title: string;
    body: string;
    deeplink: string;
  },
): Promise<void>
```

- Inserta en `notifications` siempre.
- Consulta `notification_prefs` (`profile_id`, `key = kind`); default habilitado si no
  hay fila.
- Si habilitado, inserta `outbox_events` (`type = 'push'`, `payload` con los mismos
  campos + `profileId`).
- Cualquier error se captura y se registra vía `ctx.logger`, nunca se relanza — la
  transición de negocio que la llama no debe fallar por esto (R-09).

### Capstone — `supabase/functions/push-dispatch/index.ts` (nuevo)

**Responsabilidad:** drena `outbox_events` pendientes y envía a Expo Push API.
**Depende de:** `_shared/http.ts`, `_shared/logger.ts`, `service_role` client.

**Autorización:** `verify_jwt = false` en `config.toml` — la anon key también es un JWT
válido para el gateway de Supabase, así que `verify_jwt = true` no bastaría para excluir
al cliente. En su lugar, la función exige `Authorization: Bearer <service_role key>` y
responde 401 sin leer nada si no coincide. El cron (tarea 3, MANUAL) es quien debe
enviar ese header; nunca se expone al cliente móvil ni a la web.

```typescript
export function createPushDispatchHandler(): (req: Request) => Promise<Response>
```

- Lee hasta 100 filas `outbox_events` (`type = 'push'`, `status = 'pending'`, order by
  `created_at`).
- Para cada payload, resuelve tokens vigentes en `device_push_tokens` por `profile_id`.
- Sin tokens → `status = 'skipped'`, `processed_at = now()`.
- Con tokens → arma el batch para `POST https://exp.host/--/api/v2/push/send`
  (`to`, `title`, `body`, `data: { deeplink }`).
- Respuesta por ticket: `ok` → `status = 'sent'`; `DeviceNotRegistered` → borra el token
  de `device_push_tokens` y marca `skipped`; otro error → `attempts += 1`,
  `status = 'pending'` si `attempts < 5`, si no `status = 'failed'`.
- Devuelve `{ processed, sent, skipped, failed }` para observabilidad del cron.

### Capstone — extensión de `booking-create` y `booking-transition`

Ambas funciones existentes importan `notify()` y la llaman después de la actualización
exitosa de `bookings`, dentro del mismo handler (no un trigger SQL — se mantiene la
lógica de negocio en Edge Functions donde ya vive el resto de la máquina de estados).

| Transición | Notifica a | kind |
|---|---|---|
| `booking-create` | `provider_id` | `booking` |
| `accepted` / `rejected` / `in_progress` / `completion_requested` | contraparte del actor | `booking` |
| `cancelled` | contraparte del actor | `booking` |
| `completed` | `provider_id` — el cliente es el actor, no se notifica a sí mismo | `booking` (confirmación) + `payment` (liberación) |

### VentuAPP — `src/lib/push-notifications.ts` (nuevo)

**Responsabilidad:** único punto de contacto con `expo-notifications`.
**Depende de:** `expo-notifications`, `expo-device`, `src/lib/supabase.ts`.

```typescript
export async function registerForPushNotifications(profileId: string): Promise<void>
export async function unregisterPushToken(): Promise<void>
export function addForegroundListener(onReceive: (n: Notification) => void): Subscription
export function addResponseListener(onTap: (deeplink: string | null) => void): Subscription
```

- `registerForPushNotifications`: pide permiso (`getPermissionsAsync` /
  `requestPermissionsAsync`), si concedido obtiene `getExpoPushTokenAsync()` y hace
  upsert en `device_push_tokens` (`expo_token` es `unique`, upsert por esa columna).
- `unregisterPushToken`: borra la fila de este dispositivo (por `expo_token` actual
  guardado en `device-preferences.ts`, no en SecureStore — no es secreto).
- Se llama desde `AuthProvider` (permiso al iniciar sesión, Requirement 4.1) y desde el
  flujo de `signOut` (Requirement 4.5).

### VentuAPP — `src/features/notifications/queries.ts` (nuevo)

**Responsabilidad:** hooks TanStack Query sobre `notifications` y `notification_prefs`.

```typescript
export function useNotifications(): UseQueryResult<Notification[]>
export function useMarkNotificationRead(): UseMutationResult<void, Error, string>
export function useUnreadCount(): UseQueryResult<number>
export function useNotificationPrefs(): UseQueryResult<NotificationPrefs>
export function useUpdateNotificationPref(): UseMutationResult<void, Error, { key: string; enabled: boolean }>
```

### VentuAPP — pantallas nuevas

| Ruta | Archivo | Contenido |
|---|---|---|
| `(app)/notificaciones` | `src/app/(app)/notificaciones.tsx` | Lista (Requirement 6), usa `useNotifications` |
| `(app)/cuenta/notificaciones-prefs` | `src/app/(app)/cuenta/notificaciones-prefs.tsx` | Toggles (Requirement 7) |

`ExploreHeader.tsx` (ya existe, tiene el ícono de campana) pasa a navegar a
`(app)/notificaciones` y muestra `useUnreadCount()` como badge.

---

## Data Models

No hay tablas nuevas — todas existen desde `20260926000200_schema.sql`:
`notifications`, `notification_prefs`, `device_push_tokens`, `outbox_events`.

Tipos nuevos en `src/api/types.ts` (VentuAPP), reflejando el enum
`notification_kind` de `20260926000100_enums.sql`:

```typescript
export type NotificationKind = "booking" | "payment" | "system";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  deeplink: string | null;
  readAt: string | null;
  createdAt: string;
}
```

---

## Error Handling

| Error | Origen | Manejo |
|---|---|---|
| Falla al insertar `notifications`/`outbox_events` | `notify()` | Se loguea, no revierte la transición (R-09) |
| Expo Push API responde `DeviceNotRegistered` | `push-dispatch` | Borra el token, marca `skipped`, sin reintento |
| Expo Push API responde 5xx / red caída | `push-dispatch` | `attempts += 1`, reintento en próxima corrida, `failed` al 5º intento |
| Permiso de notificaciones denegado | Cliente (SO) | Continúa sin push; no vuelve a pedir en el mismo arranque (4.2) |
| `getExpoPushTokenAsync()` falla (simulador, sin Google Play Services) | Cliente | Captura, log, la app sigue funcionando sin push |
| Deeplink a ruta inexistente | `expo-router` | Fallback a tab principal (5.3) |

Ningún `catch` vacío (P-16); en `notify()` y en el listener de push, el error se loguea
explícitamente porque callarlo aquí es la excepción documentada por R-09, no un olvido.

---

## Testing Strategy

| Nivel | Qué cubre | Dónde |
|---|---|---|
| Unitarias (Capstone) | `notify()`: respeta preferencia, no lanza si falla el insert | `supabase/functions/tests/notify.test.ts` |
| Unitarias (Capstone) | `push-dispatch`: batching, manejo de `DeviceNotRegistered`, reintentos | `supabase/functions/tests/push-dispatch.test.ts` |
| Integración manual (VentuAPP) | Permiso → token registrado → push recibido en dispositivo real (Expo Go no soporta push remoto: requiere build de desarrollo) | Manual, documentar en el PR |
| Integración manual | Preferencia deshabilitada → sin outbox, con notificación in-app | Manual contra Supabase de dev |
