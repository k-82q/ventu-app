# OBS-33 — outbox transaccional de notificaciones

## Flujo

1. `booking_events_enqueue_notifications` corre `AFTER INSERT` sobre `booking_events`.
2. El trigger deriva la contraparte desde `bookings` y crea hasta tres filas en
   `outbox_events` (`in_app`, `email`, `push`) dentro de la misma transacción.
3. `claim_outbox_events` toma lotes con `FOR UPDATE SKIP LOCKED`, incrementa
   `attempts` y entrega un lease recuperable de 120 segundos.
4. `outbox-worker` renderiza `booking.status_changed` y llama al transporte.
5. `ack_outbox_success` o `ack_outbox_failure` valida el lease antes de mutar la fila.
   Los fallos transitorios vuelven a la cola con backoff; el intento 5 o un fallo
   permanente termina en `failed` con un código controlado.

Las preferencias reutilizan el contrato existente: `booking_updates = false` evita
encolar los tres canales. La ausencia de esa preferencia mantiene los avisos habilitados.

## Garantías y límites

- El evento y su outbox se confirman o revierten juntos.
- El índice `(source_event_id, recipient_id, channel)` elimina duplicados lógicos.
- In-app inserta `notifications.outbox_event_id` único dentro del ACK: reintentar el
  ACK no duplica la bandeja.
- Email usa `Idempotency-Key: outbox/<event-id>`. Resend conserva estas claves durante
  24 horas; los cinco intentos de esta cola quedan dentro de esa ventana normal.
- Expo no ofrece exactly-once físico. Un ticket sólo significa que Expo aceptó el
  mensaje. La fila pasa a `awaiting_receipt` y se completa tras consultar el receipt;
  incluso un receipt `ok` confirma recepción por FCM/APNs, no por el dispositivo.
- Si una respuesta de envío push se pierde después de que Expo la aceptó, un reintento
  puede duplicar el push. Es un límite explícito del transporte.
- `DeviceNotRegistered` elimina únicamente tokens que pertenecen al destinatario del
  evento. El worker no acepta `userId` ni destinatarios en el request.

El payload sólo contiene `booking_id`, `from_status` y `to_status`. Correos y tokens se
resuelven durante el claim privilegiado; no se copian al payload ni se devuelven en la
respuesta HTTP. No se registran JWT, secretos ni respuestas completas de proveedores.

## Configuración pendiente por ambiente

Definir secrets de Edge Function, sin versionarlos:

```sh
supabase secrets set OUTBOX_WORKER_TOKEN='<random-long-secret>'
supabase secrets set RESEND_API_KEY='re_...'
supabase secrets set RESEND_FROM='Ventu <avisos@dominio-verificado.cl>'
supabase secrets set EXPO_ACCESS_TOKEN='...'
```

`EXPO_ACCESS_TOKEN` es opcional sólo mientras Expo Push Security esté desactivado. Si
Resend no tiene `RESEND_API_KEY` o `RESEND_FROM`, email termina en fallo observable
`RESEND_NOT_CONFIGURED`; nunca se simula éxito.

Desplegar con autenticación propia del worker (no ejecutar en este cambio):

```sh
supabase functions deploy outbox-worker --no-verify-jwt
```

Guardar URL y token en Vault y crear el cron desde SQL/Dashboard. Reemplazar marcadores
con valores del ambiente; no poner secretos literales en migraciones:

```sql
select vault.create_secret('https://PROJECT.supabase.co', 'obs33_project_url');
select vault.create_secret('SAME_RANDOM_WORKER_TOKEN', 'obs33_worker_token');

select cron.schedule(
  'obs33-outbox-worker',
  '* * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'obs33_project_url')
      || '/functions/v1/outbox-worker',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' ||
        (select decrypted_secret from vault.decrypted_secrets where name = 'obs33_worker_token')
    ),
    body := '{}'::jsonb
  );
  $$
);
```

No se crea el cron en la migración: cada ambiente debe provisionar sus secretos antes.

## Operación

Consulta de métricas, sólo para `service_role`/administración:

```sql
select * from public.outbox_metrics();
```

Entrega `pending`, `retrying`, `terminal_failed` y `oldest_pending_seconds`. Investigar
errores por `last_error_code`; el campo nunca guarda el cuerpo del proveedor.

## Pruebas

```sh
deno test --allow-env --allow-net supabase/functions/tests/outbox-*.test.ts
supabase test db
```

La segunda orden requiere Supabase CLI, Docker y PostgreSQL local. La suite pgTAP está
en `supabase/tests/notification-outbox.sql` e incluye rollback, dedupe, workers en
competencia, lease vencido, reintentos, fallo terminal, in-app, RLS, métricas y legado.
