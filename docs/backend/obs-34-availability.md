# OBS-34 · Disponibilidad, duración y zona horaria

## Autoridad

PostgreSQL decide si una reserva es válida. Web y App sólo muestran slots devueltos por `get_provider_slots` y envían su `starts_at` UTC a `booking-create`. No deben reconstruir una fecha desde `availability.weekday/start_time` ni usar la zona del navegador para aplicar reglas.

## Esquema

- `provider_profiles.timezone text not null default 'America/Santiago'`: nombre presente en `pg_timezone_names`; un valor inválido produce `P0001 / INVALID_TIMEZONE`.
- `services.duration_minutes integer not null default 60 check (> 0)`.
- `bookings.duration_minutes integer not null default 60 check (> 0)`: snapshot inmutable de la duración del servicio al crear la reserva.
- `bookings.scheduled_end_at timestamptz`: calculado por trigger como `scheduled_at + duration_minutes`.
- `availability.week_span int8multirange`: columna generada para exclusión semanal; los cuatro campos anteriores de availability no cambian.

`availability` interpreta `weekday` con domingo = 0. `end_time < start_time` termina al día siguiente y `start_time = end_time` es inválido. `availability_no_weekly_overlap` es una exclusión GiST por proveedor y rango semanal, incluida la unión domingo/lunes. Los límites son semiabiertos, por lo que `09:00–10:00` y `10:00–11:00` son adyacentes.

`bookings_no_active_overlap` es una exclusión GiST por proveedor y `tstzrange(scheduled_at, scheduled_end_at, '[)')`. Sólo bloquean `requested`, `accepted`, `in_progress` y `completion_requested`. Rechazar o cancelar libera el intervalo automáticamente.

Un proveedor no puede cambiar su zona horaria mientras tenga una reserva activa; la base rechaza la operación con `P0001 / PROVIDER_TIMEZONE_CHANGE_BLOCKED` para no reinterpretar silenciosamente reservas existentes. La reserva toma un `FOR SHARE` del perfil para serializar ese chequeo frente a un cambio concurrente. El cambio queda permitido cuando no hay intervalos activos.

## DST

`resolve_provider_local_time(local timestamp, timezone)` obtiene todos los offsets observados alrededor de la fecha y conserva sólo conversiones con round trip exacto:

- sin candidato: hora local inexistente; retorna `null` y el generador la omite;
- un candidato: conversión normal;
- varios candidatos: hora repetida; elige el UTC cronológicamente menor.

Para `America/Santiago`, las pruebas fijan el gap `2025-09-07 00:30` y la primera ocurrencia de `2025-04-05 23:30` (`2025-04-06 02:30Z`). Un booking directo en la segunda ocurrencia ambigua se rechaza con `BOOKING_INVALID_LOCAL_TIME`.

## RPC compartida de slots

```sql
public.get_provider_slots(
  p_provider_id uuid,
  p_service_id uuid,
  p_from timestamptz,
  p_to timestamptz
)
```

`p_to` debe ser posterior a `p_from` y el horizonte máximo es 31 días. El servicio debe estar activo y pertenecer al proveedor. La cadencia es la duración del servicio: un servicio de 60 minutos genera inicios cada 60 minutos que caben completos en una ventana.

Respuesta:

```text
starts_at timestamptz          -- UTC
ends_at timestamptz            -- UTC
provider_timezone text         -- IANA
local_date date                -- fecha del proveedor
local_weekday smallint         -- domingo = 0
local_start time               -- hora del proveedor
local_end time                 -- hora del proveedor
duration_minutes integer
status text                    -- available | blocked
reason text                    -- available | booked
```

No devuelve `booking_id`, `client_id`, dirección, notas ni estado comercial. Tiene `EXECUTE` sólo para `anon`, `authenticated` y `service_role`; usa `SECURITY DEFINER` con `search_path = ''` para poder responder `booked` sin saltarse RLS en otras consultas.

Ejemplo PostgREST/Supabase:

```ts
supabase.rpc("get_provider_slots", {
  p_provider_id: providerId,
  p_service_id: serviceId,
  p_from: new Date().toISOString(),
  p_to: horizon.toISOString(),
});
```

## Creación OBS-29 y transiciones OBS-30

OBS-29 conserva su payload `{ serviceId, scheduledAt, addressId?, notes? }`. El trigger ignora cualquier duración propuesta por el cliente, copia `services.duration_minutes`, verifica proveedor/servicio, exige que el intervalo quepa en una ocurrencia y deja que la exclusión atómica resuelva carreras. SQLSTATE `23P01` debe mapearse a un conflicto no sensible de slot ocupado. Un retry idempotente que retorna la reserva ya almacenada no inserta otra fila y no vuelve a competir por el intervalo.

OBS-30 sólo actualiza `status`; no cambia el snapshot ni el horario. Sus transiciones a `rejected`/`cancelled` sacan la fila del índice parcial y las demás transiciones activas conservan el bloqueo.

## Preflight y remediación

La migración aborta completa, sin borrar ni modificar bookings reales, con uno de estos errores:

- `OBS34_PREFLIGHT_AVAILABILITY_OVERLAP`: revisar los dos UUID del `DETAIL`, decidir cuál ventana es canónica y editar/eliminar manualmente la duplicada antes de reintentar.
- `OBS34_PREFLIGHT_BOOKING_OVERLAP`: revisar los dos bookings del `DETAIL`; resolver el conflicto con una transición de negocio o reprogramación autorizada, nunca con borrado silencioso.
- `OBS34_PREFLIGHT_BOOKING_OUTSIDE_AVAILABILITY`: revisar el booking del `DETAIL`; agregar/corregir availability o reprogramar mediante el flujo autorizado.

Consultas de diagnóstico antes del despliegue:

```sql
select a.id, b.id, a.provider_id
from availability a
join availability b on b.provider_id = a.provider_id and b.id > a.id
where availability_week_span(a.weekday, a.start_time, a.end_time)
   && availability_week_span(b.weekday, b.start_time, b.end_time);

select a.id, b.id, a.provider_id
from bookings a
join bookings b on b.provider_id = a.provider_id and b.id > a.id
where a.status in ('requested','accepted','in_progress','completion_requested')
  and b.status in ('requested','accepted','in_progress','completion_requested')
  and tstzrange(a.scheduled_at, a.scheduled_end_at, '[)')
   && tstzrange(b.scheduled_at, b.scheduled_end_at, '[)');
```

Ejecutar primero en una rama/local restaurada, no en producción para probar carreras. La suite `supabase/tests/availability-timezone.sql` usa `dblink` y datos aislados.
