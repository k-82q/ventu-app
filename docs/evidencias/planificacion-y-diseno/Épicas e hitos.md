# Epicas e hitos

Backlog reorganizado: **83 items** y **466 puntos** en **12 epicas** y **5 releases/hitos**.

Metodologia **Scrum**: **9 sprints de 2 semanas (S1-S9) = 18 semanas**, inicio **2026-09-07**. Las 83 historias se desarrollan dentro de ese horizonte (velocidad media ~52 pts/sprint, alcanzable con **desarrollo asistido por agentes de IA**; S8-S9 quedan como buffer de estabilizacion y piloto). El Sprint 1 absorbe el descubrimiento. Las fases F0-F5 dejan de ser cadencia y pasan a ser **releases** (incrementos de negocio). Ver `10-plan-gantt.md`.

Escenario base de capacidad: 1 web + 1 backend/BD + 1 movil + 0,5 QA + 0,5 producto/PO.

Fuentes: `00-diseno-aprobado.md`, `01-estado-y-alcance.md`, `02-matriz-brechas.md`, `03-arquitectura-objetivo.md`, `05-roadmap.md`, `06-app-movil.md`, `07-plan-implementacion.md`.

## Distribucion por ambiente

| Ambiente | Items | Puntos |
|---|---:|---:|
| Producto y Operaciones | 7 | 31 |
| Base de Datos | 11 | 66 |
| Backend | 25 | 140 |
| Frontend Web | 16 | 78 |
| App Movil | 13 | 86 |
| QA y Seguridad | 11 | 65 |
| **Total** | **83** | **466** |

## Epicas

### EP-01 · Fundacion y entorno reproducible

- **Resultado:** El entorno completo se levanta desde migraciones, la RLS negativa pasa para los cuatro actores y el CI bloquea regresiones.
- **Release / gate:** Gate 2  ·  **Sprints:** S1-S2
- **Alcance:** 11 historias / 57 puntos
- **Historias:** DB-01, PO-01, DB-02, QA-02, BE-01, DB-09, MOB-01, QA-01, WEB-01, BE-17, PO-06

### EP-02 · Identidad y cuentas

- **Resultado:** Registro/login/recuperacion endurecidos, cuenta unica cliente/proveedor y activacion de proveedor atomica y auditable.
- **Release / gate:** Gate 2  ·  **Sprints:** S2-S3
- **Alcance:** 4 historias / 18 puntos
- **Historias:** BE-02, DB-11, MOB-02, WEB-14

### EP-03 · Catalogo y vertical

- **Resultado:** Vertical unica fijada, precios en CLP enteros, catalogo indexado con estados vacio/error y paridad movil.
- **Release / gate:** Gate 2  ·  **Sprints:** S2-S3
- **Alcance:** 5 historias / 20 puntos
- **Historias:** DB-03, MOB-03, BE-19, WEB-02, WEB-15

### EP-04 · Reserva y agenda

- **Resultado:** Disponibilidad sin solapamiento, reserva idempotente y transiciones de contratacion validadas server-side por actor.
- **Release / gate:** Gate 2  ·  **Sprints:** S1-S5
- **Alcance:** 8 historias / 55 puntos
- **Historias:** DB-04, BE-03, BE-04, MOB-04, BE-18, WEB-03, WEB-04, MOB-06

### EP-05 · Pagos y liquidacion

- **Resultado:** PSP elegido, onboarding del proveedor, checkout CLP, ledger idempotente, webhooks firmados, comision, conciliacion y reembolso.
- **Release / gate:** Gate 3  ·  **Sprints:** S1-S7
- **Alcance:** 19 historias / 115 puntos
- **Historias:** PO-02, PO-03, DB-05, DB-06, BE-05, BE-06, MOB-05, WEB-05, BE-07a, BE-07b, BE-07c, BE-09, BE-15, BE-08, QA-03a, QA-03b, WEB-06, QA-03c, MOB-11

### EP-06 · Confirmacion de termino

- **Resultado:** Cierre bilateral por codigo OTP o aprobacion directa del cliente, con liberacion de fondos idempotente y auditada.
- **Release / gate:** Gate 4  ·  **Sprints:** S5-S8
- **Alcance:** 11 historias / 54 puntos
- **Historias:** DB-07, BE-10, BE-11a, MOB-08, WEB-07, WEB-08, BE-11b, MOB-07, BE-11c, BE-16, WEB-16

### EP-07 · Soporte y disputas

- **Resultado:** Casos asociados a la contratacion con evidencias, mensajes asincronicos, hold financiero y resolucion administrativa trazable.
- **Release / gate:** Gate 4  ·  **Sprints:** S2-S7
- **Alcance:** 8 historias / 58 puntos
- **Historias:** PO-04, DB-08, BE-12, BE-13, MOB-09, WEB-09, WEB-13, WEB-10

### EP-08 · Legal y consentimiento

- **Resultado:** Terminos y politicas publicados con version identificable y aceptacion del usuario registrada sin sobrescritura.
- **Release / gate:** Gate 2  ·  **Sprints:** S1-S3
- **Alcance:** 3 historias / 11 puntos
- **Historias:** PO-05, DB-10, WEB-11

### EP-09 · Notificaciones y outbox

- **Resultado:** Outbox transaccional con reintentos, plantillas de eventos criticos y push con deep links que refrescan el estado remoto.
- **Release / gate:** Gate 3  ·  **Sprints:** S3-S5
- **Alcance:** 3 historias / 13 puntos
- **Historias:** BE-14, MOB-10, BE-20

### EP-10 · App movil: base, tiendas y hardening

- **Resultado:** Proyecto Expo propio (sin WebView), comportamiento con conectividad degradada, builds de tienda y publicacion cerrada.
- **Release / gate:** Gate 5  ·  **Sprints:** S7-S8
- **Alcance:** 3 historias / 21 puntos
- **Historias:** MOB-12, MOB-13, QA-05

### EP-11 · Calidad, seguridad y observabilidad

- **Resultado:** E2E por actor en web y movil, caos de pagos en sandbox, revision de seguridad prepiloto y logs/alertas de flujos criticos.
- **Release / gate:** Gate 5  ·  **Sprints:** S7-S9
- **Alcance:** 5 historias / 31 puntos
- **Historias:** WEB-12, QA-04, QA-06, QA-09, BE-21

### EP-12 · Piloto y operacion

- **Resultado:** Runbooks de pago y soporte probados, UAT medido y decision go/no-go con evidencia.
- **Release / gate:** Gate 5  ·  **Sprints:** S9-S9
- **Alcance:** 3 historias / 13 puntos
- **Historias:** QA-07, QA-08, PO-07

## Releases / hitos

| Release / gate | Sprint | Fecha proyectada | Condicion de salida |
|---|---|---|---|
| Gate 1 - Flujo financiero viable | S1 | 2026-09-18 | PSP viable en Chile confirmado por escrito/sandbox; lenguaje legal de retencion acordado; vertical y reglas de cancelacion preliminares; decision go/no-go financiera. |
| Gate 2 - Fundacion segura | S5 | 2026-11-13 | Entorno reproducible desde migraciones y seed; RLS negativa pasa para visitante, cliente, proveedor y admin; web y movil se autentican contra el mismo entorno. |
| Gate 3 - Pagos de punta a punta | S7 | 2026-12-11 | Pago sandbox idempotente E2E; webhook duplicado no duplica efectos; proveedor ve bruto, comision y neto; la conciliacion detecta divergencias. |
| Gate 4 - Confirmacion y hold | S8 | 2026-12-25 | El codigo de termino no se reutiliza ni se adivina; una incidencia bloquea la liberacion; admin resuelve con trazabilidad; web y movil muestran el mismo estado. |
| Gate 5 - Hardening y piloto | S9 | 2027-01-08 | Flujo feliz y fallos principales pasan E2E; sin hallazgos criticos abiertos; runbooks listos; piloto acotado aprobado. |

## Cambios respecto del backlog anterior (59 items)

- **Metodologia Scrum (horizonte 18 semanas):** anadidos campos `Sprint`, `Sprint Dates`, `Backlog Order` y `Release`; 9 sprints de 2 semanas (S1-S9); las fases F0-F5 pasan de cadencia a releases; los gates se anclan al sprint donde termina su alcance; el descubrimiento entra en el Sprint 1.
- **Supuesto de ejecucion:** desarrollo asistido por agentes de IA. Acelera construccion (scaffolding, CRUD, UI, pruebas, docs); no acelera igual la revision humana, la seguridad (RLS/idempotencia/webhooks), el spike comercial/legal del PSP ni el piloto. Ver `10-plan-gantt.md`.
- **Historias de 13 pts divididas:** BE-07 -> BE-07a/b/c ; BE-11 -> BE-11a/b/c ; QA-03 -> QA-03a/b/c.
- **Historias nuevas** para cerrar brechas de `02-matriz-brechas.md`: PO-06, PO-07, DB-11, BE-15, BE-16, BE-17, BE-18, BE-19, BE-20, BE-21, WEB-12, WEB-13, WEB-14, WEB-15, WEB-16, MOB-12, MOB-13, QA-09.
- **Actor corregido** en cada historia segun el "Como <actor>" real; `Sistema` queda solo para outbox, auditoria y webhooks.
- **Criterios de aceptacion** reescritos en formato Dado/Cuando/Entonces, con al menos un escenario negativo en flujos de dinero o datos privados.
- **Jerarquia real**: 12 epicas como tareas padre + 5 hitos, historias enlazadas por `Epic` y `Parent`.
- **Historias moviles** integradas en su epica funcional con `Environment = Mobile` (no una epica movil monolitica). EP-10 queda solo para base Expo, tiendas y hardening.
- **Campos anadidos**: `Start Date`, `Due Date` (= ventana del sprint), `Owner Role`, `Estimate Confidence`, `Milestone`, `RQ`.
- **CSV en UTF-8 con BOM** para el importador de hojas de calculo de ClickUp.
