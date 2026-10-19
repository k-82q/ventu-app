# OBS-76 — conciliación de pagos con el PSP

## Flujo

1. `payment-reconcile` recibe un POST autenticado con un token estático de
   worker (mismo patrón que `outbox-worker`), nunca con el JWT de un usuario.
2. Resuelve el período: si el body no trae `periodStart`/`periodEnd`, usa el
   día calendario completo anterior (aproximado a `UTC-3` fijo — no es un
   corte contable exacto, alcanza para un reporte diario).
3. Crea una fila en `reconciliation_reports` (`status = 'running'`).
4. Por cada `payments` del período con `raw->>'token'` no nulo (el token real
   de Webpay — `psp_reference` es nuestro buy_order, Webpay no lo acepta en
   `status()`; ver `record_payment_checkout_result`, 20261018235000), pide el
   estado a Webpay (`webpayClient.status`, en `_shared/webpay-client.ts`) y
   compara contra `gross_amount`:
   - `amount` distinto → `amount_mismatch`.
   - Si el monto coincide, compara si ambos lados están de acuerdo en que la
     plata ya se capturó: Webpay en `AUTHORIZED`/`CAPTURED`/
     `PARTIALLY_NULLIFIED` vs. nuestro `status` en
     `paid`/`release_pending`/`released`/`refunded`/`disputed` (vocabulario
     real tomado de `record_payment_checkout_result`, la única función de
     este repo que ya valida una respuesta real de Webpay) →
     `status_mismatch` si no coinciden.
   - Sin respuesta del PSP (red, token no encontrado) → `psp_not_found`.
   - Nada de lo anterior → coincide; no se guarda fila, solo se cuenta.
5. Cada divergencia queda como fila en `reconciliation_items`. El reporte
   termina con los tres contadores (`checked_count`, `match_count`,
   `divergence_count`) y `status = 'completed'`.
6. Si hubo divergencias, se encola una alerta por **email** (canal del
   outbox existente) a cada `profiles.is_admin = true`, con el `template_key`
   `payment_reconciliation.divergence` (nuevo en `outbox-worker/templates.ts`).

## Decisiones y supuestos (revisar si Webpay se comporta distinto)

- `AUTHORIZED`/`CAPTURED`/`PARTIALLY_NULLIFIED` son los únicos estados de
  Webpay que cuentan como "ya capturado" — el resto (`FAILED`, `REJECTED`,
  `NULLIFIED`, `REVERSED`, `INITIALIZED`) cuenta como "todavía no". Si en
  integración real aparecen más estados, ajustar `PSP_CAPTURED_STATUSES`/
  `classifyDivergence` en `compare.ts`.
- No hay endpoint de Webpay para listar transacciones de un período: el job
  itera los pagos locales y pide el estado uno por uno con el mismo
  `status(token)` que ya usa `payment-checkout`. No se inventó ninguna
  llamada nueva al PSP.
- Solo se persiste una fila por divergencia, no por cada pago conciliado —
  los "coincide" quedan solo en el contador del reporte.
- La alerta va solo por email: no existe todavía una pantalla admin que lea
  `notifications` in-app, así que un canal in-app quedaría sin nadie
  mirándolo. Si se agrega esa pantalla, sumar el canal `in_app` es un
  `insert` más en `enqueueDivergenceAlert` (`store.ts`).
- Cada corrida crea un reporte nuevo (no hay dedupe por período): esto es
  observación, no una mutación financiera, así que no necesita la
  idempotencia que sí exigen los comandos de pago (R-02).

## Fuera de alcance (a propósito)

Ningún ajuste automático de saldos. El reporte y la alerta son para que
alguien de Operaciones investigue — `confirm_service_completion`,
`booking-transition` y el resto de las mutaciones financieras siguen siendo
los únicos caminos para mover plata.

## Configuración pendiente por ambiente

```sh
supabase secrets set RECONCILE_WORKER_TOKEN='<random-long-secret>'
```

Reusa las credenciales de Webpay que ya configura `payment-checkout`
(`WEBPAY_COMMERCE_CODE`, `WEBPAY_API_KEY`, `WEBPAY_ENVIRONMENT`).

Desplegar con autenticación propia del worker (no ejecutar en este cambio):

```sh
supabase functions deploy payment-reconcile --no-verify-jwt
```

Cron diario (reemplazar marcadores con valores del ambiente):

```sql
select cron.schedule(
  'obs76-payment-reconcile',
  '0 7 * * *',  -- 04:00 Chile aprox., después de que cierre el día anterior
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'obs33_project_url')
      || '/functions/v1/payment-reconcile',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' ||
        (select decrypted_secret from vault.decrypted_secrets where name = 'obs76_reconcile_worker_token')
    ),
    body := '{}'::jsonb
  );
  $$
);
```

## Pruebas

```sh
deno test --node-modules-dir=manual --allow-env --allow-net supabase/functions/tests/payment-reconcile.test.ts supabase/functions/tests/outbox-templates.test.ts
supabase test db
```

La segunda requiere Supabase CLI, Docker y PostgreSQL local — no se corrió
en este cambio.
