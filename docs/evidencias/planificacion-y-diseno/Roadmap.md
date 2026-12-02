# Roadmap estimado web, backend, base de datos y móvil

## Supuestos de capacidad

Escenario base:

- 1 frontend web.
- 1 backend/base de datos.
- 1 mobile.
- 0,5 QA/automatización.
- 0,5 producto/UX/operaciones.
- Revisión legal/comercial puntual para pagos.

Duración estimada: **18 semanas**, más margen de 2 semanas si onboarding comercial del PSP o publicación en tiendas se retrasa. Con solo dos desarrolladores full-stack, estimar **28–34 semanas**.

Las fechas se expresan por semana relativa porque no se entregó fecha de inicio ni disponibilidad nominal.

## Fases

| Fase | Semanas | Resultado de salida |
|---|---:|---|
| F0 Descubrimiento y control | 1–2 | PSP preseleccionado, vertical fijada, esquema recuperado/reconstruido, riesgos legales identificados |
| F1 Fundación segura | 3–5 | Migraciones, RLS probada, contratos, CI, observabilidad base, scaffolding móvil |
| F2 Marketplace consistente | 6–8 | Web estabilizada, reserva server-side, CLP, móvil con auth/catálogo/perfiles |
| F3 Pagos de punta a punta | 9–12 | Onboarding proveedor, checkout, webhooks, comisión, conciliación; móvil reserva/pago |
| F4 Confirmación y soporte | 13–15 | OTP/aprobación, bloqueo de payout, casos/evidencias/admin; paridad móvil crítica |
| F5 Hardening y piloto | 16–18 | E2E, seguridad, accesibilidad, tiendas, runbooks y piloto controlado |

## Trabajo paralelo por frente

| Semana | Base de datos | Backend | Web | Móvil | QA/Producto |
|---:|---|---|---|---|---|
| 1–2 | Inventario y baseline | Spike PSP y contratos | Auditoría UX/rutas | Arquitectura y prototipo navegación | Vertical, políticas, legal y métricas |
| 3–5 | Migraciones, constraints, RLS, seeds | Comandos auth/reserva, outbox | Upgrade deps, lazy routes, estados | Proyecto Expo, auth, design tokens | CI, fixtures, test plan y threat model |
| 6–8 | Slots/booking atómicos, índices | Reserva y transiciones seguras | Dashboard cliente/proveedor y CLP | Catálogo, detalle, perfil, onboarding proveedor | Pruebas RLS, contratos y accesibilidad |
| 9–12 | Payments/ledger/eventos | Checkout, webhook, conciliación | Checkout, estados de pago, pagos proveedor | Reserva, checkout, estados y push | Sandbox, duplicados, fallos y runbooks |
| 13–15 | Confirmations/support/audit | OTP, hold, resolución/reembolso | Confirmación, soporte y admin | Confirmación, evidencias y soporte | E2E cruzado y pruebas operativas |
| 16–18 | Advisors, backups, performance | Alertas, rate limits, hardening | Performance, legal, errores | Store builds, deep links, hardening | UAT, pentest acotado, piloto y go/no-go |

## Hitos y gates

### Gate 1 — Fin semana 2

- Proveedor de pagos viable en Chile confirmado por escrito/sandbox.
- Lenguaje legal para retención/autorización acordado.
- Vertical y reglas de cancelación preliminares.
- Decisión go/no-go del flujo financiero.

### Gate 2 — Fin semana 5

- Entorno nuevo reproducible desde migraciones y seed.
- RLS negativa pasa para cliente, proveedor, visitante y admin.
- Web y móvil pueden autenticarse contra el mismo entorno.

### Gate 3 — Fin semana 12

- Pago sandbox idempotente de punta a punta.
- Webhook duplicado no duplica efectos.
- Proveedor ve bruto, comisión y neto.
- Conciliación detecta divergencias.

### Gate 4 — Fin semana 15

- Código de término no puede reutilizarse ni adivinarse razonablemente.
- Incidencia bloquea la liberación.
- Admin puede resolver con trazabilidad.
- Web y móvil muestran el mismo estado.

### Gate 5 — Fin semana 18

- Flujo feliz y principales fallos pasan E2E.
- Sin hallazgos críticos abiertos.
- Runbooks de pago/soporte listos.
- Piloto acotado aprobado.

## Camino crítico

PSP y reglas legales → esquema financiero → backend idempotente/webhooks → checkout → confirmación/hold → conciliación → piloto.

El diseño visual avanzado, la expansión del catálogo y funcionalidades promocionales no deben desplazar este camino.

## Presupuesto de alcance por puntos

Distribución inicial orientativa del backlog:

| Frente | Puntos aproximados | Participación |
|---|---:|---:|
| Producto/Operaciones | 26 | 7% |
| Base de datos | 61 | 16% |
| Backend | 113 | 29% |
| Frontend web | 60 | 15% |
| Aplicación móvil | 73 | 19% |
| QA/Seguridad | 60 | 15% |

Total del backlog inicial: 393 puntos distribuidos en 59 ítems. Los puntos sirven para capacidad relativa, no para convertirlos directamente en horas.

## Métricas del piloto

- Activación de proveedores con onboarding financiero completo.
- Publicaciones activas por proveedor.
- Conversión catálogo → solicitud → pago.
- Aceptación del proveedor.
- Servicios confirmados sin incidencia.
- Tiempo hasta confirmación y liberación.
- Incidencias por 100 contrataciones y tiempo de resolución.
- Reembolsos y fallos de conciliación.
- Crash-free sessions móvil y errores frontend.
