# OBS-69 — activación operativa y traspaso

Guía para el Owner o administrador del proyecto Supabase `<proyecto-ref>`.
No contiene valores de secretos. Ejecutar los comandos remotos sólo con autorización
administrativa y después de revisar los nueve eventos históricos indicados en el
handoff.

## 1. Estado desplegado

El siguiente estado fue validado por APP antes de este traspaso:

- Migración OBS-69 desplegada: `20261026000100_obs69_otp_flow.sql`.
- Edge Functions desplegadas y actualizadas: `request-completion`,
  `confirm-completion` y `booking-transition`.
- `confirm_service_completion` sólo acepta al proveedor de la reserva y mueve
  atómicamente `in_progress + pending` a `completion_requested + confirmed`.
- La conformidad posterior sigue siendo una acción separada del cliente.
- Los nueve eventos históricos del outbox fueron marcados como `failed`.
- Los códigos OTP vencidos fueron retirados/redactados.
- Las pruebas locales aprobadas: 375 pgTAP y 46 pruebas Deno.

No se debe volver a ejecutar la migración ni modificar pagos, Webpay o WEB durante
esta activación.

## 2. Secretos y responsables

El Owner administra los valores en Supabase Secrets/Vault. Developer sólo puede
verificar estado y ejecutar pruebas autorizadas.

| Uso | Supabase Secret | Responsable |
| --- | --- | --- |
| Autenticación del worker | `OUTBOX_WORKER_TOKEN` | Owner |
| Email | `RESEND_API_KEY`, `RESEND_FROM` | Owner/administrador de correo |
| Push Expo | `EXPO_ACCESS_TOKEN` | Owner; opcional si Expo Push Security está desactivado |
| URL usada por Cron | Vault `obs33_project_url` | Owner |
| Token usado por Cron | Vault `obs33_worker_token` | Owner |

`SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` son variables internas de Edge
Functions; no se copian al repositorio ni se colocan en Vault para este cron.
`obs33_worker_token` debe contener exactamente el mismo valor que
`OUTBOX_WORKER_TOKEN`, sin mostrarlo en terminal, logs o documentación.

## 3. Provisionamiento verificable

### 3.1 Desplegar el worker

El Owner debe confirmar que el código remoto corresponde al PR aprobado y desplegar:

```sh
supabase functions deploy outbox-worker --project-ref <proyecto-ref> --no-verify-jwt
supabase secrets set --project-ref <proyecto-ref> \
  OUTBOX_WORKER_TOKEN='<valor-generado-fuera-del-repositorio>'
```

Configurar también `RESEND_API_KEY`, `RESEND_FROM` y, si corresponde,
`EXPO_ACCESS_TOKEN`. Nunca usar el JWT de un usuario como token del worker.

### 3.2 Verificar autenticación antes de crear Cron

Desde una terminal segura del Owner, probar el endpoint sin imprimir el token:

```sh
curl -i -X POST \
  "https://<proyecto-ref>.supabase.co/functions/v1/outbox-worker" \
  -H "Authorization: Bearer ${OUTBOX_WORKER_TOKEN}" \
  -H "Content-Type: application/json" \
  --data '{}'
```

Resultado esperado: HTTP `200` con `ok: true`. `401` significa token incorrecto;
`503` significa que `OUTBOX_WORKER_TOKEN` no está configurado. No activar Cron si
esta prueba falla.

### 3.3 Crear Vault y Cron sin duplicados

Crear los secretos desde el Dashboard o SQL sólo con sus valores reales fuera del
repositorio. Los nombres siguientes son los ya utilizados por OBS-33:

```sql
select vault.create_secret('https://<proyecto-ref>.supabase.co', 'obs33_project_url');
select vault.create_secret('<MISMO_VALOR_QUE_OUTBOX_WORKER_TOKEN>', 'obs33_worker_token');
```

No pegar esos valores en una migración, un commit ni un ticket. Antes de programar,
verificar sólo presencia y no el contenido:

```sql
select name, length(decrypted_secret) > 0 as configured
from vault.decrypted_secrets
where name in ('obs33_project_url', 'obs33_worker_token')
order by name;
```

Debe devolver exactamente dos filas con `configured = true`. Después, ejecutar una
sola vez este bloque. Si el job ya existe, no crea otro:

```sql
do $$
begin
  if not exists (
    select 1 from vault.decrypted_secrets
    where name = 'obs33_project_url' and nullif(decrypted_secret, '') is not null
  ) then
    raise exception 'OBS69_PROJECT_URL_SECRET_MISSING';
  end if;

  if not exists (
    select 1 from vault.decrypted_secrets
    where name = 'obs33_worker_token' and nullif(decrypted_secret, '') is not null
  ) then
    raise exception 'OBS69_WORKER_TOKEN_SECRET_MISSING';
  end if;

  if exists (select 1 from cron.job where jobname in ('obs33-outbox-worker', 'obs69-outbox-worker')) then
    raise notice 'OUTBOX_WORKER_CRON_ALREADY_CONFIGURED';
  else
    perform cron.schedule(
      'obs33-outbox-worker',
      '* * * * *',
      $cron$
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
      $cron$
    );
  end if;
end
$$;
```

El bloque no devuelve los valores de Vault. Verificar la programación sin exponer
la definición completa del comando:

```sql
select jobid, jobname, schedule, active
from cron.job
where jobname in ('obs33-outbox-worker', 'obs69-outbox-worker');
```

Debe existir una sola fila, con `active = true`. Si se necesita detenerlo:

```sql
select cron.unschedule(jobid)
from cron.job
where jobname in ('obs33-outbox-worker', 'obs69-outbox-worker');
```

## 4. Cola y aislamiento de OTP

Antes de activar Cron, confirmar que no queden eventos históricos procesables:

```sql
select status, channel, template_key, count(*)
from public.outbox_events
where template_key = 'service_confirmation.requested'
group by status, channel, template_key
order by status, channel;

select count(*) as pending_historical_otp
from public.outbox_events
where template_key = 'service_confirmation.requested'
  and status in ('pending', 'processing', 'awaiting_receipt');

select count(*) as otp_in_non_in_app
from public.outbox_events
where template_key = 'service_confirmation.requested'
  and channel in ('email', 'push')
  and payload ? 'code';
```

Resultados previos esperados: `pending_historical_otp = 0` y
`otp_in_non_in_app = 0`. No seleccionar `payload->>'code'`, ni copiar payloads a
logs o tickets. El único canal permitido para un OTP nuevo es `in_app`.

Consultar la salud del worker con privilegios administrativos:

```sql
select * from public.outbox_metrics();
```

Revisar también `cron.job_run_details` y los logs de Edge Functions. Un evento
`service_confirmation.requested` nuevo debe pasar por `claim_outbox_events`; los
leases son de 120 segundos y los fallos terminan con códigos controlados.

## 5. E2E sin cobro real

Usar cuentas de prueba y una reserva futura cubierta por disponibilidad. No abrir
Webpay ni ejecutar `payment-checkout`.

1. Crear la reserva desde APP y comprobar `payment_status = not_started`.
2. Aceptarla y llevarla a `in_progress` como proveedor.
3. Pulsar “Llegué a la visita”; comprobar que sólo se crea un OTP pendiente.
4. Esperar la ejecución de Cron o invocar manualmente el worker con el token del
   Owner; comprobar una notificación `in_app` para el cliente.
5. Verificar que email/push no contienen `code`.
6. Introducir el OTP desde el flujo móvil del proveedor.
7. Comprobar `confirmation_status = confirmed` y `status = completion_requested`.
8. Firmar la conformidad como cliente y comprobar `status = completed`.
9. Confirmar que no hubo filas de Webpay, checkout ni liberación de pago.

También probar una vez un OTP inválido y uno vencido. Deben devolver error genérico;
el quinto intento inválido debe bloquear y derivar a soporte. No reintentar
automáticamente ni pulsar renovación repetidamente.

## 6. Diagnóstico y recuperación

| Síntoma | Diagnóstico | Recuperación |
| --- | --- | --- |
| `401 UNAUTHENTICATED` | Header distinto del token configurado | Rotar `OUTBOX_WORKER_TOKEN` y `obs33_worker_token`; repetir prueba manual |
| `503 WORKER_NOT_CONFIGURED` | Secret de Edge Function ausente | Configurar `OUTBOX_WORKER_TOKEN` y volver a probar |
| `500 REDACTION_FAILED` | RPC de redacción o migración no disponible | Detener Cron, revisar logs y permisos; no marcar eventos manualmente como entregados |
| `500 CLAIM_FAILED` | RPC, conexión o `service_role` inválido | Detener Cron, revisar logs y estado de migraciones |
| Cola pendiente sin avance | Cron inactivo o `pg_net` sin ejecuciones | Revisar `cron.job_run_details`, reactivar sólo después de corregir el token |
| `RESEND_NOT_CONFIGURED` | Faltan `RESEND_API_KEY` o `RESEND_FROM` | Configurar email o aceptar temporalmente fallos email; nunca simular entrega |
| Push no entregado | Token Expo inválido o sin `EXPO_ACCESS_TOKEN` | Revisar tokens y receipts; `in_app` sigue siendo el canal verificable |

Para recuperar de forma segura, primero desactivar Cron, conservar los eventos y
consultar `last_error_code`. No borrar `outbox_events`, no reactivar OTP históricos
y no editar hashes o estados de `service_confirmations` manualmente.

## 7. Criterios de operación

Declarar OBS-69 operativo sólo cuando se cumpla todo lo siguiente:

- Migración y tres funciones responden en el proyecto remoto con las revisiones del PR.
- `OUTBOX_WORKER_TOKEN` está configurado y la llamada autenticada devuelve `200`.
- Vault contiene URL y token no vacíos, sin valores en código o logs.
- Existe exactamente un cron canónico `obs33-outbox-worker` activo.
- No hay OTP históricos procesables ni códigos en email/push.
- La prueba E2E completa termina en `completed` sin cobro real.
- OTP inválido, vencido y bloqueado muestran el comportamiento esperado.
- `confirmation_status` y `status` se actualizan sólo después de la respuesta backend.
- No se observa liberación de pago antes de la conformidad del cliente.

Si falta cualquiera de estos puntos, el estado correcto es **bloqueado operativamente**,
no “operativo parcial”.
