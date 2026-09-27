# ADR 0001 — Modelo de datos único y custodia de doble entrada

- **Estado:** Propuesto (borrador v0.1)
- **Fecha:** 2026-09-13
- **Decisores:** equipo Ventu (web + móvil)
- **Relacionado:** [Modelo de datos Ventu](#modelo-de-datos) · `../../src/api/types.ts` · `../../../Capstone/PRODUCT.md` · `../../../Capstone/PLAN.md` · backlog Jira `OBS` etiqueta `[MOBILE]`

---

## Contexto

Ventu es **un solo producto** con dos superficies: la web (la desarrolla otra parte del equipo) y la app móvil (Expo, este repo). Mercado **Chile, CLP únicamente**. La versión previa "HogarListo" fue el mock/piloto (Colombia, COP, sin pagos) y ya no representa el producto.

El **núcleo del producto es el pago retenido en custodia**: el cliente paga por adelantado, el dinero queda retenido y se libera al maestro solo cuando el cliente **firma la conformidad**. La app ya modela este dominio en `src/api/types.ts` con tres estados separados (contratación, pago, conformidad), pero **no existe backend**: hoy todo es mock.

El esquema Supabase heredado de HogarListo no sirve como base:

- usa `price_cop` (Colombia) en una app CLP;
- no tiene ninguna tabla de pago, escrow, conformidad, casos de soporte, notificaciones ni idempotencia;
- su `booking_status` es más pobre que el que la UI ya usa.

Necesitamos un modelo de datos **canónico y compartido** por web y móvil, sin divergencia de datos, y una integración financiera robusta declarada desde el diseño (movemos dinero de terceros en custodia).

## Decisión

1. **Una sola instancia Supabase** como fuente de verdad para web y móvil. Mismo Auth/JWT, mismas RLS, mismos datos, Realtime compartido. No hay bases separadas por cliente ni por mercado.

2. **Contrato compartido en un monorepo** (`packages/core`): tipos + esquemas `zod` + cliente de API los importan tanto la web (Vite) como la app (Expo). La UI **no inventa estados**: los deriva de este contrato. (Anticipa el ítem "Móvil (Expo)" de `PLAN.md`.)

3. **El dinero es un libro mayor de doble entrada.** Montos en **CLP entero (`bigint`)**, nunca float. Cada operación escribe un `txn_group` de asientos balanceados que **suma cero** en `ledger_entries` (append-only, sin UPDATE/DELETE). Los saldos (custodia, por pagar, comisión) se **derivan** sumando el ledger; ningún campo de saldo se edita.

4. **Estados separados como `enum` de BD** (`booking_status`, `payment_status`, `confirmation_status`, tal cual `types.ts`), con la **máquina de estados forzada server-side**. Cada transición deja un asiento append-only en `booking_events`.

5. **Separación de accesos:** lecturas por **PostgREST + RLS** (TanStack Query); **comandos financieros por Edge Functions** con service-role, **idempotencia obligatoria** (`idempotency_keys`) y validación de firma de webhook (`webhook_events` con dedupe).

6. **PSP: Webpay Plus (Transbank).** Ventu **nunca** almacena PAN/CVV: solo `psp_token` + `last4` + marca. Alcance PCI reducido (el checkout vive en Webpay).

7. **Robustez financiera declarada desde el modelo** (no "post-MVP"): integridad del dinero, idempotencia/consistencia, PSP/PCI, control de acceso, auditabilidad, resiliencia/DR y cumplimiento chileno. El detalle vive en el documento de modelo de datos enlazado arriba.

## Alternativas consideradas

| Alternativa | Por qué se descartó |
|---|---|
| **Dos bases separadas** (web CO / móvil CL) | Divergencia de datos garantizada, doble Auth/RLS. Es un solo producto y un solo mercado (Chile). |
| **Mantener el esquema HogarListo** (COP, sin pagos) | No soporta el núcleo del producto: custodia, conformidad, casos. |
| **Saldo como campo `balance` mutable** | No auditable ni conciliable; condiciones de carrera al sumar/restar. El ledger append-only lo evita. |
| **Firebase u otro BaaS** | Se pierde Postgres/RLS/SQL ya invertido y la contabilidad relacional de doble entrada. |
| **Mutaciones financieras directas desde el cliente** (INSERT vía RLS) | Imposible forzar la máquina de estados, la idempotencia y la firma del PSP. Los comandos deben pasar por Edge Functions. |

## Consecuencias

**Positivas**
- Una sola fuente de verdad: web y móvil ven exactamente los mismos datos y estados.
- Contabilidad auditable y conciliable contra el PSP; el dinero siempre cuadra.
- Escala: paginación keyset, índices por RLS, particionamiento y réplicas de lectura como camino claro (sin rehacer el modelo).
- Seguridad por diseño: RLS en todo, comandos aislados en Edge Functions, PCI acotado.

**Costos / trabajo que habilita**
- Requiere montar el **monorepo** y extraer `packages/core` antes de escalar features.
- Más superficie que un CRUD simple: Edge Functions, ledger, outbox, conciliación.
- Disciplina de **migraciones versionadas** (nada de editar por el dashboard).

**Riesgos**
- Complejidad del ledger y de la conciliación con Transbank → mitigado con conciliación diaria y alertas de descuadre.
- Cumplimiento chileno (Ley 19.628, boleta SII) debe entrar temprano, no al final.

## Decisiones abiertas (se resuelven más adelante)

Se registran aquí para no perderlas; **no bloquean** este ADR:

1. **Comisión de plataforma** — ¿porcentaje configurable o fijo? ¿se aplica al liberar? Afecta los asientos del `txn_group` de liberación.
2. **Payouts** — ¿tabla real de transferencias por lote (`payouts`) o vista derivada del ledger por ahora?
3. **Holds de agenda** — duración del bloqueo de franja durante el checkout para evitar doble reserva.
4. **Expiración de la conformidad** — plazo tras el cual `confirmation_status` pasa a `expired` y su efecto sobre la custodia.
5. **Particionamiento** — a partir de qué volumen se particionan `ledger_entries`, `notifications`, `booking_events` por `created_at`.

## Próximos pasos

1. Migraciones SQL numeradas: `enums → tablas → RLS → triggers (rating, ledger) → seed (comunas, categorías, legal)`.
2. Auth Supabase + adaptador SecureStore en la app (OBS-23).
3. Reemplazar los mocks de `src/api` por lecturas PostgREST+RLS.
4. Edge Functions: reserva + retención Webpay (OBS-56/32) → liberación por conformidad (OBS-81) → código del proveedor (OBS-69).
