# Requirements Document — Notificaciones push (OBS-42)

## Introduction

Ventu ya tiene el esquema de notificaciones en la base canónica (`notifications`,
`notification_prefs`, `device_push_tokens`, `outbox_events`) pero nada lo llena ni lo
drena: las Edge Functions de booking no escriben notificaciones, no existe función que
envíe push, y VentuAPP no pide permiso ni registra el token del dispositivo. Hoy un
cliente o un maestro solo se entera de un cambio de estado de su reserva si abre la app.

El invariante central: **todo cambio de estado relevante de una reserva deja un rastro en
`notifications` (para el centro de notificaciones in-app) y, si el destinatario tiene
push habilitado, en `outbox_events` (para el envío asíncrono).** El envío nunca bloquea la
transición de negocio — si falla el push, la reserva ya cambió de estado.

Esta feature cruza dos repos que comparten la misma instancia Supabase: **Capstone**
(Edge Functions, `supabase/functions/`) y **VentuAPP** (cliente móvil y el esquema
canónico, `supabase/migrations/`).

**Notación EARS** — igual que en `autenticacion-movil/requirements.md`. Trazabilidad:
`<requisito>.<criterio>`, reglas de negocio `R-nn`, prohibiciones `P-nn`.

---

## Requirements

### Requirement 1: Registro de notificación en cambios de reserva

**User Story:** Como cliente o maestro, quiero que cada cambio relevante de mi reserva
quede registrado como notificación, para poder revisarlo aunque no haya recibido el push.

#### Acceptance Criteria

1.1. WHEN `booking-create` crea una reserva THE SYSTEM SHALL insertar una notificación
     `kind = 'booking'` para el `provider_id` con `deeplink` a `/reserva/:id`.
1.2. WHEN `booking-transition` mueve una reserva a `accepted`, `rejected`,
     `in_progress`, `completion_requested`, `completed` o `cancelled` THE SYSTEM SHALL
     insertar una notificación para la contraparte del actor que ejecutó la transición
     (si el proveedor acepta, notifica al cliente; si el cliente cancela, notifica al
     proveedor). En `completed` el actor es el cliente, así que la contraparte —y única
     destinataria de la notificación `kind: 'booking'`— es el proveedor.
1.3. WHEN se libera el pago en custodia (`completed`) THE SYSTEM SHALL insertar además
     una notificación `kind = 'payment'` para el proveedor.
1.4. THE SYSTEM SHALL insertar la fila en `notifications` dentro de la misma transacción
     lógica que la actualización de `bookings`, nunca como paso posterior que pueda
     perderse. (R-08)
1.5. IF la inserción de la notificación falla THEN THE SYSTEM SHALL registrar el error
     sin revertir la transición de la reserva — la notificación es un efecto secundario,
     no una condición de la máquina de estados. (R-09)

### Requirement 2: Encolado para envío push

**User Story:** Como usuario con push habilitado, quiero recibir una notificación en mi
dispositivo aunque no tenga la app abierta.

#### Acceptance Criteria

2.1. WHEN se crea una notificación para un `profile_id` THE SYSTEM SHALL verificar su
     preferencia en `notification_prefs` (clave = `notification_kind` de la fila); si no
     existe preferencia explícita, el envío está habilitado por defecto.
2.2. WHERE la preferencia está habilitada THE SYSTEM SHALL insertar una fila en
     `outbox_events` con `type = 'push'` y `payload` con `profile_id`, `title`, `body`,
     `deeplink`.
2.3. WHERE la preferencia está deshabilitada THE SYSTEM SHALL omitir la fila de
     `outbox_events` — la notificación in-app se crea igual (1.1–1.3).
2.4. THE SYSTEM SHALL dejar `outbox_events.status = 'pending'` al insertar.

### Requirement 3: Envío del push encolado

**User Story:** Como sistema, quiero drenar la cola de push de forma confiable y sin
duplicar envíos.

#### Acceptance Criteria

3.1. THE SYSTEM SHALL exponer una Edge Function (`push-dispatch`) que lee hasta N filas
     `pending` de `outbox_events` con `type = 'push'`, ordenadas por `created_at`.
3.2. WHEN una fila referencia un `profile_id` sin tokens en `device_push_tokens` THE
     SYSTEM SHALL marcar la fila `processed_at` con `status = 'skipped'` sin reintentar.
3.3. WHEN el envío a Expo Push API responde error de token inválido
     (`DeviceNotRegistered`) THE SYSTEM SHALL eliminar el token de
     `device_push_tokens` para no reintentar contra un dispositivo desinstalado.
3.4. WHEN el envío tiene éxito THE SYSTEM SHALL marcar la fila `status = 'sent'` y
     `processed_at = now()`.
3.5. IF el envío falla por error transitorio (red, 5xx) THEN THE SYSTEM SHALL
     incrementar `attempts` y dejar `status = 'pending'` para reintento; tras 5
     intentos THE SYSTEM SHALL marcar `status = 'failed'`.
3.6. THE SYSTEM SHALL agrupar hasta 100 mensajes por request a Expo Push API (límite del
     proveedor), nunca uno por request.
3.7. `push-dispatch` SHALL autenticarse con `service_role` — no es invocable por el
     cliente (no tiene JWT de usuario que verificar, se llama por cron). (R-02 extendido)

### Requirement 4: Registro del dispositivo desde la app

**User Story:** Como usuario de VentuAPP, quiero que la app registre mi dispositivo para
recibir push, sin que me lo pida de forma intrusiva.

#### Acceptance Criteria

4.1. WHEN el usuario inicia sesión por primera vez en un dispositivo THE SYSTEM SHALL
     solicitar el permiso de notificaciones del sistema operativo.
4.2. IF el usuario deniega el permiso THEN THE SYSTEM SHALL continuar sin push — ninguna
     pantalla queda bloqueada ni insiste en el mismo arranque.
4.3. WHEN el permiso está concedido THE SYSTEM SHALL obtener el Expo push token y
     hacer upsert en `device_push_tokens` (`profile_id`, `expo_token`, `platform`).
4.4. THE SYSTEM SHALL actualizar `last_seen_at` del token cada vez que la app pasa a
     primer plano con sesión activa, para que `push-dispatch` nunca envíe a un token
     abandonado silenciosamente sin evidencia de uso reciente.
4.5. WHEN el usuario cierra sesión THE SYSTEM SHALL eliminar el token de este
     dispositivo de `device_push_tokens` — un dispositivo compartido no debe recibir
     push de una cuenta de la que se salió. (R-10)

### Requirement 5: Recepción y navegación

**User Story:** Como usuario, quiero que tocar una notificación push me lleve directo al
contenido relevante.

#### Acceptance Criteria

5.1. WHEN la app está en background o cerrada y el usuario toca el push THE SYSTEM SHALL
     abrir la app y navegar al `deeplink` de la notificación (p. ej. `/reserva/:id`).
5.2. WHEN la app está en foreground y llega un push THE SYSTEM SHALL mostrar un aviso
     in-app (toast del sistema de tema existente) en vez de la notificación nativa del
     SO, y navegar al deeplink si el usuario lo toca.
5.3. IF el `deeplink` no corresponde a una ruta válida THEN THE SYSTEM SHALL navegar al
     tab principal en vez de fallar silenciosamente o crashear.

### Requirement 6: Centro de notificaciones in-app

**User Story:** Como usuario, quiero ver el historial de mis notificaciones dentro de la
app, con o sin push habilitado.

#### Acceptance Criteria

6.1. THE SYSTEM SHALL mostrar una pantalla con las notificaciones del usuario ordenadas
     por `created_at` descendente, leídas y no leídas visualmente distinguibles.
6.2. WHEN el usuario abre una notificación no leída THE SYSTEM SHALL marcar `read_at`.
6.3. THE SYSTEM SHALL mostrar un indicador de no leídas accesible desde la pantalla
     principal (badge en la campana ya presente en `ExploreHeader`).
6.4. WHERE no hay notificaciones THE SYSTEM SHALL mostrar un estado vacío con mensaje
     explicativo, no una lista en blanco.

### Requirement 7: Preferencias de notificación

**User Story:** Como usuario, quiero decidir qué tipos de notificación push recibo.

#### Acceptance Criteria

7.1. THE SYSTEM SHALL mostrar una pantalla de preferencias con un toggle por
     `notification_kind` (`booking`, `payment`, `system`).
7.2. WHEN el usuario cambia un toggle THE SYSTEM SHALL hacer upsert en
     `notification_prefs` (`profile_id`, `key`, `enabled`) de inmediato, sin botón
     "guardar" adicional.
7.3. THE SYSTEM SHALL dejar claro en la UI que desactivar un tipo no afecta el historial
     in-app (Requirement 6), solo el envío push (Requirement 2).

---

## Reglas de negocio nuevas

- **R-08**: la notificación in-app de un cambio de reserva se escribe en la misma
  operación que el cambio, nunca en un paso separado que pueda perderse.
- **R-09**: un fallo al escribir una notificación nunca revierte ni bloquea la
  transición de negocio que la origina.
- **R-10**: cerrar sesión en un dispositivo elimina su token de push — evita enviar
  notificaciones de una cuenta a quien ya no es su usuario en ese teléfono.

## Limitaciones conocidas (aceptadas, no bloquean OBS-42)

- **Ejecuciones de cron solapadas** pueden leer las mismas filas `pending` y enviar el
  push dos veces. Se mitiga operativamente con un cron cuyo intervalo no se solapa con
  el tiempo de ejecución (tarea 3), no con un estado `processing` en la fila — eso
  queda para una iteración futura si el volumen lo justifica.
- **Recibos asíncronos de Expo** (el segundo request que confirma entrega real) no se
  consultan; `push-dispatch` solo mira la respuesta inmediata del primer request. Un
  `DeviceNotRegistered` que aparece solo en el recibo tardío no limpia el token. Fuera
  de alcance de este spec.

## Fuera de alcance (este spec)

- Notificaciones por email (post-MVP, ver `Capstone/PLAN.md`).
- Rich push (imágenes, acciones inline) — solo título + cuerpo + deeplink.
- Programar el cron de `push-dispatch` es un paso **MANUAL** (Supabase Dashboard /
  `pg_cron`), no una tarea de código.
