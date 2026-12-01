# Base de datos de Ventu

Motor **PostgreSQL** administrado en **Supabase** (Auth, Storage, RLS, RPC y Edge Functions).
Un solo esquema `public` compartido por la app móvil y la web. Documentación generada desde
el esquema real desplegado (volcado de estructura, sin datos) y desde el historial de Git.

> Las migraciones SQL no se publican en este repositorio. Esta carpeta documenta el modelo
> implementado, su seguridad y quién construyó cada parte.

## Cifras del esquema

| Elemento | Cantidad |
|---|---|
| Tablas | 42 |
| Tipos enumerados (máquinas de estado) | 14 |
| Llaves foráneas | 75 |
| Índices adicionales | 34 (5 únicos) |
| Tablas con RLS activo | 42 |
| Políticas RLS | 98 |
| Funciones / RPC | 81 (75 `SECURITY DEFINER`) |
| Triggers | 34 |
| Migraciones versionadas | 69 |
| Suites de pruebas de BD (pgTAP) | 43 |
| Edge Functions | 29 |

## Decisiones de diseño

1. **Estados separados.** Contratación (`booking_status`), pago (`payment_status`) y
   conformidad (`confirmation_status`) son enums independientes: cada uno evoluciona sin
   romper a los otros, y la transición válida se fuerza en el servidor.
2. **Auditoría por eventos.** Cada transición de reserva queda en `booking_events`; pagos,
   liberaciones, soporte y moderación tienen tablas de auditoría *append-only* protegidas por
   triggers que rechazan UPDATE/DELETE.
3. **Dinero en enteros.** Montos en CLP como enteros; libro mayor de **doble entrada**
   (`ledger_accounts`, `ledger_entries`) con saldos derivados, nunca editados.
4. **Custodia.** `payments` → `provider_obligations` → `payout_release_intents` → `payouts`:
   el dinero se libera solo con la conformidad confirmada del cliente.
5. **Sin dobles reservas.** Índice único parcial sobre prestador + horario para reservas activas.
6. **Idempotencia.** `idempotency_keys` y `admin_moderation_idempotency`: reintentar una
   operación devuelve el mismo resultado.
7. **Seguridad por fila.** RLS en 42 tablas; la identidad sale del JWT (`auth.uid()`).
   Las operaciones sensibles corren como funciones `SECURITY DEFINER` con `search_path` fijo.
8. **Sin datos de tarjeta.** `payment_methods` guarda solo token del PSP, últimos 4 dígitos y marca.
9. **Escalabilidad.** Migraciones reproducibles, índices en las consultas frecuentes,
   `timestamptz` en todas las fechas y cola `outbox_events` para notificaciones asíncronas.

## Documentos

| Documento | Contenido |
|---|---|
| [modelo-entidad-relacion.md](modelo-entidad-relacion.md) | Diagramas ER por dominio |
| [diccionario-datos.md](diccionario-datos.md) | Cada tabla con columnas, tipos, llaves y restricciones |
| [estados-y-enums.md](estados-y-enums.md) | Valores de cada máquina de estados |
| [seguridad-rls.md](seguridad-rls.md) | Políticas RLS por tabla |
| [funciones-y-triggers.md](funciones-y-triggers.md) | RPC, funciones de servidor y triggers |
| [historial-migraciones.md](historial-migraciones.md) | Las 69 migraciones con fecha y autor |
| [pruebas-bd.md](pruebas-bd.md) | Suites pgTAP y Edge Functions con autor |

## Aporte por integrante (base de datos y backend)

| Integrante | Migraciones | Suites pgTAP | Edge Functions creadas |
|---|---|---|---|
| Carlos Rueda | 27 | 9 | 9 |
| Vicente Riquelme | 39 | 32 | 19 |
| Jordan Guevara | 3 | 2 | 1 |
