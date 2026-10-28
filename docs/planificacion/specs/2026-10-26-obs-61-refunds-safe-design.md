# OBS-61 — propuesta técnica y de negocio para reembolsos seguros

## Intento

Implementar la autoridad backend para solicitar y reconciliar reembolsos Webpay sin convertir Webpay en escrow, Split ni payout. El código debe poder probarse con fakes y fallar cerrado cuando una decisión comercial o una capacidad externa no esté aprobada.

## Hechos verificados

- `payments` conserva el importe bruto y el desglose `platform_fee`, `processor_fee` y `provider_net` como enteros CLP. La migración OBS-50 ya impone `provider_net = gross_amount - platform_fee - processor_fee`.
- Webpay Plus es el comercio único de Ventu. El checkout local usa `create`, `commit` y `status`; el token real se guarda solo en `payments.raw` para service role.
- Transbank documenta `POST /rswebpaytransaction/api/webpay/v1.2/transactions/{token}/refunds` con `{amount}`. Una respuesta puede ser `REVERSED` o `NULLIFIED`; `status` expone `NULLIFIED`, `PARTIALLY_NULLIFIED` y `balance`.
- `support_cases.payout_hold` existe y es un freno de soporte, pero no está conectado a un payout real.
- `payouts` existe como tabla histórica, pero no hay adaptador contratado, credenciales ni Edge Function operativa para transferir fondos.
- `payment_audit_events` es append-only y está restringido a service role. No existe una tabla específica de operaciones refund.

## Propuestas CP-02, CP-03 y CP-04

### CP-02 — política de reembolsos

La autoridad es el pago capturado/conciliado, nunca el importe enviado por el cliente ni el precio actual del servicio. `maximum_refundable = gross_amount - sum(successful refund amounts)`. Una operación `pending`, `processing` o `unknown` bloquea otra devolución del mismo pago hasta resolución. Una clave repetida con el mismo hash devuelve la misma operación; el mismo key con otro cuerpo produce 409.

Estados: `pending` (intención durable), `processing` (solo observabilidad), `succeeded`, `failed` (rechazo conocido), `unknown` (timeout o respuesta no concluyente). Solo `succeeded` descuenta el acumulado. `unknown` se recupera primero con `status`; nunca se envía automáticamente otro refund.

Total y parcial son técnicamente posibles, pero Transbank puede rechazar parciales en ciertos tipos de transacción/cuotas. El endpoint devuelve el resultado y el backend no fuerza una política distinta. Porcentajes, penalizaciones, ventanas y quién absorbe fees quedan pendientes de aprobación.

### CP-03 — comisiones y saldo del proveedor

Mientras no exista política aprobada de fees, no se calculan porcentajes ni se rellenan valores faltantes. El refund usa el desglose entero e inmutable de `payments` como fuente de autoridad; no copia ni reinterpreta fees en la operación. La obligación interna al proveedor queda preparada con `gross_amount`, fees nullable, `provider_net`, `held` y `payout_hold=true`, pero no se crea ni ajusta automáticamente desde OBS-61: cualquier asiento de obligación requiere la política CP-03 aprobada. Nunca se inventa una reversa ni se permite saldo negativo.

Ejemplo no normativo: pago de $50.000 CLP, fees aún desconocidos → reembolso máximo técnico $50.000; no se afirma que el proveedor deba recibir $50.000 ni que Ventu absorba un costo. Si se aprueba un futuro desglose $5.000 + $1.000 + $44.000, una devolución de $20.000 requiere una regla aprobada de imputación antes de crear asientos.

### CP-04 — transferencias al proveedor

Webpay no transfiere al proveedor. El adaptador de payout debe permanecer no operativo hasta contratar/verificar un PSP de transferencias, onboarding/KYC, destinatario y conciliación. El backend puede registrar una obligación interna y un `payout_hold`, pero no ejecuta transferencias ni marca `paid`. Si un proveedor ya recibió fondos, un refund posterior se trata como excepción/recuperación manual; no se simula reversa.

## Arquitectura implementable ahora

Crear `payment_refunds` con una operación durable por solicitud, hash de payload, monto CLP, motivo, estado, error operativo, baseline/resultado Webpay y actor admin. `provider_obligations` conserva la infraestructura de obligación con fees nullable, estado `held` y `payout_hold=true` por defecto; no tiene acceso cliente ni ejecuta transferencias, y OBS-61 no la muta hasta que CP-03 defina asientos. RPCs service-role-only calculan el máximo bajo lock, validan admin/motivo/estado y registran la intención; otra RPC aplica el resultado bajo lock y escribe `payment_audit_events`/outbox atómicamente.

La Edge Function valida JWT y `Idempotency-Key`, llama al PSP fuera de la transacción y usa `status` para recuperación. No se añaden secretos ni despliegues. El payout real queda explícitamente deshabilitado.

## Decisiones para aprobación

1. ¿Qué estados de reserva permiten refund y qué ventana comercial aplica?
2. ¿Cómo se imputan `platform_fee` y `processor_fee` en total/parcial refund?
3. ¿Puede reembolsarse un pago después de `released` y quién asume una eventual deuda del proveedor?
4. ¿Qué proveedor/mecanismo de payout, KYC, límites, conciliación y reversa se contratará?
5. ¿Qué canal operativo resuelve un Webpay `unknown` que `status` no pueda clasificar?

Hasta aprobarlas, la solicitud/reconciliación técnica de refund queda disponible con las validaciones anteriores; la imputación económica al proveedor y el payout real permanecen deliberadamente deshabilitados. Un proveedor ya pagado requiere incidencia y recuperación manual, no una falsa transferencia inversa.
