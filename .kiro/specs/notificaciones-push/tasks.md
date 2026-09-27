# Implementation Plan — Notificaciones push (OBS-42)

Cruza dos repos. Cada tarea indica su repo. Dentro de un repo, el orden es secuencial
(2 depende de 1); entre repos, las tareas de VentuAPP 4–7 no dependen de que Capstone
esté desplegado para poder escribirse y probarse contra `notifications`/
`notification_prefs` directamente — solo el *envío push real* (Requirement 3) necesita
que `push-dispatch` esté desplegado. El **hito demostrable** está en la tarea 6: un
usuario ve su historial de notificaciones in-app aunque el push todavía no esté
conectado de punta a punta.

Una tarea de `tasks.md` por pull request (prohibición 21 / R-mismo patrón en Capstone).

---

- [x] 1. **[Capstone]** Función compartida `notify()` + integrarla en booking-create/transition
    - [x] 1.1 Crear `supabase/functions/_shared/notify.ts`
        - Inserta `notifications`, consulta `notification_prefs`, encola
          `outbox_events` si corresponde (Requirements 1, 2)
        - Nunca relanza error (R-09)
        - _Requirements: 1.4, 1.5, 2.1, 2.2, 2.3, 2.4_
    - [x] 1.2 Integrar en `supabase/functions/booking-create/index.ts`
        - Notifica al `provider_id` al crear la reserva
        - _Requirements: 1.1_
    - [x] 1.3 Integrar en `supabase/functions/booking-transition/index.ts`
        - Notifica a la contraparte en cada transición de la tabla del diseño
        - En `completed`, notifica también `kind: 'payment'` al proveedor
        - _Requirements: 1.2, 1.3_
    - [x] 1.4 Tests unitarios `supabase/functions/tests/notify.test.ts`
        - Preferencia deshabilitada → sin fila en outbox
        - Fallo simulado de insert → no lanza
        - _Requirements: 1.5, 2.3_

- [x] 2. **[Capstone]** Edge Function `push-dispatch`
    - [x] 2.1 Crear `supabase/functions/push-dispatch/index.ts`
        - Lee lote de `outbox_events` pendientes, resuelve tokens, llama Expo Push API
        - Maneja `DeviceNotRegistered`, reintentos con `attempts`, tope de 5
        - Cliente `service_role`, sin verificación de JWT de usuario
        - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_
    - [x] 2.2 Registrar en `supabase/config.toml`
        - _Requirements: 3.7_
    - [x] 2.3 Tests unitarios `supabase/functions/tests/push-dispatch.test.ts`
        - Batching a 100, token inválido se borra, reintento incrementa `attempts`
        - _Requirements: 3.3, 3.5, 3.6_

- [ ] 3. **[MANUAL, Capstone]** Programar el drenado
    - Supabase Dashboard → Edge Functions → Cron, o `pg_cron` llamando `push-dispatch`
      cada 1 minuto con el `service_role` key.
    - Criterio de salida: una fila `pending` de prueba en `outbox_events` pasa a `sent`
      o `skipped` sin intervención manual dentro de 2 minutos.
    - _Requirements: 3.1_

- [x] 4. **[VentuAPP]** Registro del dispositivo
    - [x] 4.1 Agregar dependencia `expo-notifications` a `package.json`
        - Justificar en la PR (prohibición 22)
    - [x] 4.2 Crear `src/lib/push-notifications.ts`
        - `registerForPushNotifications`, `unregisterPushToken`,
          `addForegroundListener`, `addResponseListener`
        - _Requirements: 4.1, 4.2, 4.3_
    - [x] 4.3 Llamar `registerForPushNotifications` desde `AuthProvider` al detectar
          `SIGNED_IN` por primera vez en la sesión
        - _Requirements: 4.1_
    - [x] 4.4 Llamar `unregisterPushToken` en el flujo de `signOut` existente (perfil)
        - _Requirements: 4.5_
    - [x] 4.5 Refrescar `last_seen_at` del token al volver a foreground con sesión
        - Usar `AppState` de React Native; sin nueva dependencia
        - _Requirements: 4.4_

- [ ] 5. **[VentuAPP]** Recepción y navegación
    - [ ] 5.1 Registrar `addForegroundListener` y `addResponseListener` en
          `src/app/_layout.tsx` (una vez, junto al resto de providers)
        - Foreground → toast del sistema existente (`theme/toast.tsx`)
        - Tap (background o foreground) → `router.push(deeplink)`
        - _Requirements: 5.1, 5.2_
    - [ ] 5.2 Fallback de deeplink inválido → tab principal
        - _Requirements: 5.3_

- [ ] 6. **[VentuAPP]** Centro de notificaciones in-app
    - [ ] 6.1 Crear `src/api/types.ts` → tipo `AppNotification` + `NotificationKind`
        - _Requirements: 6.1_
    - [ ] 6.2 Crear `src/features/notifications/queries.ts`
        - `useNotifications`, `useMarkNotificationRead`, `useUnreadCount`
        - _Requirements: 6.1, 6.2, 6.3_
    - [ ] 6.3 Crear `src/app/(app)/notificaciones.tsx`
        - Lista con leídas/no leídas distinguibles, estado vacío (Requirement 6.4)
        - Marca `read_at` al abrir
        - _Requirements: 6.1, 6.2, 6.4_
    - [ ] 6.4 Cablear badge en `src/components/ExploreHeader.tsx`
        - Ícono de campana ya existe: navega a `(app)/notificaciones` y muestra
          `useUnreadCount()`
        - _Requirements: 6.3_

- [ ] 7. **[VentuAPP]** Preferencias de notificación
    - [ ] 7.1 Extender `src/features/notifications/queries.ts`
        - `useNotificationPrefs`, `useUpdateNotificationPref`
        - _Requirements: 7.2_
    - [ ] 7.2 Crear `src/app/(app)/cuenta/notificaciones-prefs.tsx`
        - Un toggle por `notification_kind`, upsert inmediato sin botón guardar
        - Nota aclaratoria: no afecta el historial in-app (Requirement 7.3)
        - _Requirements: 7.1, 7.2, 7.3_
    - [ ] 7.3 Enlazar desde la pantalla de perfil existente
        - _Requirements: 7.1_

- [ ] 8. Verificación final
    - [ ] 8.1 Smoke test manual con build de desarrollo (Expo Go no recibe push remoto)
        - Permiso concedido → token en `device_push_tokens` → transición de reserva →
          fila en `outbox_events` → `push-dispatch` la envía → notificación recibida
        - Logout → token del dispositivo eliminado
        - Preferencia deshabilitada → sin outbox, con notificación in-app
        - `make verify` (VentuAPP) y el equivalente de Capstone en verde
        - _Requirements: todos_
