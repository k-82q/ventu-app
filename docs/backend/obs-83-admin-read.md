# OBS-83 — contratos de lectura administrativa

Los tres productores reciben `POST` con JWT de Supabase en `Authorization: Bearer ...`.
Todos responden el envelope común `{ ok, data, correlationId }` y verifican que el
actor autenticado tenga `profiles.is_admin = true` usando service role únicamente dentro
de la función.

## Pagos

`admin-payments` recibe `{ filter?: "all" | "failed" | "retained", page?: number, pageSize?: number }`.
`pageSize` queda limitado a 50. `retained` cubre `authorized_or_held`, `release_pending`
y `disputed`. La respuesta es `{ items, page, pageSize, total }`.

Cada item expone solo el identificador de pago/reserva, estado, monto bruto CLP,
timestamps financieros y creación. No expone `raw`, `psp_reference`, `idempotency_key`,
tokens, respuestas Webpay ni credenciales.

## Auditoría

`admin-payment-audit` recibe `{ paymentId?: uuid, caseId?: uuid, limit?: number }` y
exige uno de los dos identificadores. Devuelve `{ items }` con eventos de estado de
pago, operaciones de reembolso, resoluciones y auditoría de la incidencia. `limit` está
limitado a 100. `payment_refunds.psp_response` y payloads privados no se envían.

## Evidencia

`admin-case-evidence` recibe `{ caseId: uuid, attachmentId: uuid }`. Reutiliza
`create_support_case_signed_url`, que valida la pertenencia del adjunto al caso y el
rol admin, y genera una URL firmada de Storage válida por 300 segundos. Nunca devuelve
la ruta interna ni acceso persistente.

La transferencia bancaria automática, el levantamiento de hold y el registro de pago
manual siguen fuera de estos contratos; pertenecen a OBS-75/OBS-84 y no se simulan aquí.
