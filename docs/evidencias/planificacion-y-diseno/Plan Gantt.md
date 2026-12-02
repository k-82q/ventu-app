# Plan de releases, sprints y carta Gantt

Derivado de las historias del backlog (`08-backlog-historias.md` / `clickup-import.csv`). Metodologia **Scrum**.

## Marco Scrum

- **Horizonte fijo:** el proyecto se ejecuta en **18 semanas = 9 sprints de 2 semanas (S1-S9)**. Las 83 historias se completan dentro de ese horizonte.
- **Roles:** Product Owner (mantiene y ordena el Product Backlog), Scrum Master (facilita, quita impedimentos), Equipo de Desarrollo (web + backend/BD + movil + QA) **apoyado por agentes de IA** para generacion de codigo, pruebas y documentacion.
- **Con agentes de IA el cuello deja de ser tipear codigo y pasa a ser la revision:** cada historia exige revision humana del incremento y de la Definicion de Hecho antes de darse por Done; el equipo dimensiona la capacidad de review, no solo la de desarrollo.
- **Cadencia por sprint:** Sprint Planning (define el Sprint Goal y el Sprint Backlog), Daily Scrum, Sprint Review (demo del incremento), Sprint Retrospective. Refinamiento continuo (~10% de la capacidad).
- **Artefactos:** Product Backlog ordenado por `Backlog Order` (lo mantiene el PO); Sprint Backlog = historias del sprint + subtareas + Sprint Goal; Incremento = lo que cumple la Definicion de Hecho de `04-estructura-clickup.md`.
- **Descubrimiento:** los spikes (PO-01 vertical, PO-02 PSP, PO-06 E2E movil) y la recuperacion de esquema (DB-01) van en el **Sprint 1**, junto con la fundacion. Su salida son ADRs y el entorno reproducible; el Gate 1 se evalua en la Review del Sprint 1.
- **Definition of Ready / Done:** las de `04-estructura-clickup.md`. Ninguna historia entra a un sprint sin criterios verificables, dependencias resueltas y tamano <= 8 pts (los 13 ya se dividieron en a/b/c).
- **Estados del tablero:** Backlog -> Ready -> In Progress -> In Review -> QA -> (Blocked) -> Done.

## Modelo de estimacion y velocidad

- El punto es medida **relativa** (Fibonacci 1-2-3-5-8), no horas. Spikes (PO-01, PO-02, PO-06) **time-boxed**: su estimacion es un tope de esfuerzo.
- Total backlog: **466 pts** en **9 sprints** => velocidad media objetivo **~52 pts/sprint**. Los puntos se estimaron para un equipo humano; con **desarrollo asistido por agentes de IA** esa velocidad es alcanzable e incluso holgada en S8-S9 (que quedan como buffer de estabilizacion). El equipo confirma la velocidad real en cada Planning (burndown/burnup) y re-estima si el factor de aceleracion difiere de lo previsto.
- El reparto de historias por sprint de abajo respeta el orden de dependencias y equilibra puntos; **es una propuesta de partida**, no un compromiso: lo confirma el equipo sprint a sprint.
### Desarrollo asistido por IA: que acelera y que no

| Se acelera fuerte (agentes) | Sigue acotado por tiempo humano |
|---|---|
| Scaffolding, CRUD, migraciones, DTOs/Zod, componentes de UI, formularios | Revision de codigo y de criterios de aceptacion (DoD) |
| Redaccion de pruebas unitarias, fixtures, E2E base, datos semilla | Diseno de invariantes de seguridad: RLS, idempotencia, firma de webhooks |
| Boilerplate de Edge Functions, clientes API, tipos compartidos web/movil | Spike y onboarding **comercial/legal** del PSP (PO-02, PO-03, PO-05): dependen de terceros, no de codigo |
| Documentacion, runbooks, catalogos de plantillas | Pruebas en **sandbox real del PSP** y en **builds reales** iOS/Android |
| Refactors mecanicos, correccion de lint/tipos, actualizacion de deps | Revision de seguridad prepiloto, UAT y decision go/no-go (EP-11, EP-12) |

**Implicacion para el plan:** las epicas de construccion (EP-01 a EP-09) absorben bien puntos por sprint con agentes. Las de **verificacion y piloto** (EP-10 hardening, EP-11, EP-12) NO se comprimen igual porque su cuello es humano y de terceros: por eso el **Sprint 9 se mantiene completo** como sprint de estabilizacion + piloto y no se recorta.

### Contingencia (si el ritmo no se sostiene)

El camino critico de pagos (spike PSP -> ledger -> webhooks -> checkout -> confirmacion -> hold -> conciliacion) es una cadena larga con poco paralelismo. Si un sprint no cierra su meta, la primera palanca es **mover a `Deuda / Post-MVP`** las historias `Normal`/`Low` (WEB-12, WEB-15, WEB-16, MOB-12, BE-16, BE-20, DB-03, PO-07) y/o **diferir parte de la paridad movil** a una segunda entrega; el camino critico no se toca.

## Plan de sprints

| Sprint | Fechas | Objetivo | Pts | Acum | Historias |
|---|---|---|---:|---:|---|
| S1 | 2026-09-07 -> 2026-09-18 | Descubrimiento (spikes PSP y E2E movil, recuperacion de esquema, textos legales) e incremento de fundacion y entorno reproducible + pagos y liquidacion. | 58 | 58 | BE-01, DB-01, DB-02, PO-01, QA-02, DB-04, PO-02, PO-03, PO-05 |
| S2 | 2026-09-21 -> 2026-10-02 | Incremento demoable de fundacion y entorno reproducible + identidad y cuentas. | 59 | 117 | BE-17, DB-09, MOB-01, PO-06, QA-01, WEB-01, BE-02, DB-11, MOB-02, BE-19, DB-03, BE-03, PO-04 |
| S3 | 2026-10-05 -> 2026-10-16 | Incremento demoable de reserva y agenda + catalogo y CLP. | 59 | 176 | WEB-14, MOB-03, WEB-02, WEB-15, BE-04, BE-18, MOB-04, WEB-03, WEB-04, DB-10, WEB-11, BE-14 |
| S4 | 2026-10-19 -> 2026-10-30 | Incremento demoable de pagos y liquidacion. | 58 | 234 | BE-05, BE-06, BE-07a, BE-07b, BE-07c, DB-05, DB-06, MOB-05, WEB-05 |
| S5 | 2026-11-02 -> 2026-11-13 | Incremento demoable de pagos y liquidacion + reserva y agenda. | 60 | 294 | MOB-06, BE-08, MOB-11, QA-03a, QA-03b, QA-03c, WEB-06, DB-07, DB-08, BE-20, MOB-10 |
| S6 | 2026-11-16 -> 2026-11-27 | Incremento demoable de soporte y disputas + confirmacion de termino. | 58 | 352 | BE-09, BE-10, BE-11a, MOB-08, BE-12, BE-13, MOB-09, WEB-09 |
| S7 | 2026-11-30 -> 2026-12-11 | Incremento demoable de confirmacion de termino + soporte y disputas. | 60 | 412 | BE-15, BE-11b, BE-11c, BE-16, MOB-07, WEB-07, WEB-08, WEB-10, WEB-13, MOB-12, QA-04 |
| S8 | 2026-12-14 -> 2026-12-25 | Incremento demoable de app movil: base y tiendas + calidad y seguridad. | 23 | 435 | WEB-16, MOB-13, QA-05, WEB-12 |
| S9 | 2026-12-28 -> 2027-01-08 | Incremento demoable de calidad y seguridad + piloto. | 31 | 466 | BE-21, QA-06, QA-09, PO-07, QA-07, QA-08 |

## Releases / hitos (anclados a sprint)

Cada gate es un **checkpoint de scope**: se evalua en la Sprint Review del sprint donde termina el alcance de sus epicas. No es una fase separada.

| Release / gate | Sprint | Fecha | Condicion de salida |
|---|---|---|---|
| Gate 1 - Flujo financiero viable | S1 | 2026-09-18 | PSP viable en Chile confirmado por escrito/sandbox; lenguaje legal de retencion acordado; vertical y reglas de cancelacion preliminares; decision go/no-go financiera. |
| Gate 2 - Fundacion segura | S5 | 2026-11-13 | Entorno reproducible desde migraciones y seed; RLS negativa pasa para visitante, cliente, proveedor y admin; web y movil se autentican contra el mismo entorno. |
| Gate 3 - Pagos de punta a punta | S7 | 2026-12-11 | Pago sandbox idempotente E2E; webhook duplicado no duplica efectos; proveedor ve bruto, comision y neto; la conciliacion detecta divergencias. |
| Gate 4 - Confirmacion y hold | S8 | 2026-12-25 | El codigo de termino no se reutiliza ni se adivina; una incidencia bloquea la liberacion; admin resuelve con trazabilidad; web y movil muestran el mismo estado. |
| Gate 5 - Hardening y piloto | S9 | 2027-01-08 | Flujo feliz y fallos principales pasan E2E; sin hallazgos criticos abiertos; runbooks listos; piloto acotado aprobado. |

## Camino critico

Spike PSP + reglas legales (PO-01, PO-02, PO-03) -> ledger financiero (DB-05, DB-06) -> backend idempotente y webhooks (BE-05, BE-06, BE-07a/b/c) -> checkout (WEB-05, MOB-05) -> confirmacion y hold (BE-10, BE-11a/b/c) -> soporte con hold (DB-08, BE-12, BE-13) -> conciliacion y runbooks (BE-08, QA-07) -> UAT y gate de piloto (QA-08).

Backend/BD concentra **206 pts** (44% del backlog) y casi todo el camino critico: es donde el equipo debe concentrar capacidad y pairing para sostener la velocidad objetivo.

## Cronograma por historia

| ID | Historia | Epica | Release | Sprint | Fechas | Pts | Depende |
|---|---|---|---|---|---|---:|---|
| BE-01 | Crear la base segura de Edge Functions | EP-01 | F1 | S1 | 2026-09-07 -> 2026-09-18 | 5 | DB-01|DB-02 |
| DB-01 | Recuperar y versionar el esquema actual | EP-01 | F0 | S1 | 2026-09-07 -> 2026-09-18 | 8 | - |
| DB-02 | Definir y activar RLS por actor | EP-01 | F1 | S1 | 2026-09-07 -> 2026-09-18 | 8 | DB-01 |
| PO-01 | Seleccionar y fijar la vertical inicial | EP-01 | F0 | S1 | 2026-09-07 -> 2026-09-18 | 3 | - |
| QA-02 | Automatizar las pruebas de RLS | EP-01 | F1 | S1 | 2026-09-07 -> 2026-09-18 | 8 | DB-02 |
| DB-04 | Modelar reserva y slots atomicos | EP-04 | F1 | S1 | 2026-09-07 -> 2026-09-18 | 8 | DB-01|DB-02 |
| PO-02 | Spike: validar proveedor de pagos para Chile | EP-05 | F0 | S1 | 2026-09-07 -> 2026-09-18 | 8 | PO-01 |
| PO-03 | Definir la politica de cobro y liberacion | EP-05 | F0 | S1 | 2026-09-07 -> 2026-09-18 | 5 | PO-02 |
| PO-05 | Preparar terminos y consentimientos para Chile | EP-08 | F1 | S1 | 2026-09-07 -> 2026-09-18 | 5 | PO-02|PO-03 |
| BE-17 | Endurecer registro: rate-limit y consentimiento | EP-01 | F1 | S2 | 2026-09-21 -> 2026-10-02 | 3 | BE-01 |
| DB-09 | Crear eventos de auditoria append-only | EP-01 | F1 | S2 | 2026-09-21 -> 2026-10-02 | 5 | DB-01 |
| MOB-01 | Crear el proyecto Expo propio | EP-01 | F1 | S2 | 2026-09-21 -> 2026-10-02 | 5 | BE-01 |
| PO-06 | Spike: herramienta E2E movil (Maestro vs Detox) | EP-01 | F1 | S2 | 2026-09-21 -> 2026-10-02 | 2 | MOB-01 |
| QA-01 | Crear el CI minimo | EP-01 | F1 | S2 | 2026-09-21 -> 2026-10-02 | 5 | DB-01 |
| WEB-01 | Actualizar dependencias y dividir el bundle | EP-01 | F1 | S2 | 2026-09-21 -> 2026-10-02 | 5 | - |
| BE-02 | Activar proveedor de forma atomica | EP-02 | F1 | S2 | 2026-09-21 -> 2026-10-02 | 5 | BE-01 |
| DB-11 | Asegurar Storage y datos de contacto | EP-02 | F1 | S2 | 2026-09-21 -> 2026-10-02 | 5 | DB-01|DB-02 |
| MOB-02 | Autenticar con sesion segura en movil | EP-02 | F1 | S2 | 2026-09-21 -> 2026-10-02 | 5 | MOB-01 |
| BE-19 | Migrar la moneda a CLP entero | EP-03 | F2 | S2 | 2026-09-21 -> 2026-10-02 | 3 | DB-01 |
| DB-03 | Indexar el catalogo y sus relaciones | EP-03 | F1 | S2 | 2026-09-21 -> 2026-10-02 | 3 | DB-01 |
| BE-03 | Crear reserva idempotente | EP-04 | F2 | S2 | 2026-09-21 -> 2026-10-02 | 8 | DB-04|BE-01 |
| PO-04 | Definir la matriz de soporte y SLA | EP-07 | F1 | S2 | 2026-09-21 -> 2026-10-02 | 5 | PO-03 |
| WEB-14 | Perfil de cliente y proveedor con validacion chilena | EP-02 | F2 | S3 | 2026-10-05 -> 2026-10-16 | 3 | BE-02 |
| MOB-03 | Explorar el catalogo nativo | EP-03 | F2 | S3 | 2026-10-05 -> 2026-10-16 | 8 | MOB-01|DB-03 |
| WEB-02 | Mostrar precios y textos en CLP | EP-03 | F2 | S3 | 2026-10-05 -> 2026-10-16 | 3 | DB-03|BE-19 |
| WEB-15 | Catalogo: paginacion, estados vacio y error | EP-03 | F2 | S3 | 2026-10-05 -> 2026-10-16 | 3 | DB-03 |
| BE-04 | Controlar transiciones de contratacion por actor | EP-04 | F2 | S3 | 2026-10-05 -> 2026-10-16 | 8 | BE-03 |
| BE-18 | Disponibilidad sin solapamiento y con zona horaria | EP-04 | F2 | S3 | 2026-10-05 -> 2026-10-16 | 5 | DB-04 |
| MOB-04 | Reservar desde el movil | EP-04 | F2 | S3 | 2026-10-05 -> 2026-10-16 | 8 | MOB-02|BE-03 |
| WEB-03 | Crear el dashboard del cliente (/app) | EP-04 | F2 | S3 | 2026-10-05 -> 2026-10-16 | 5 | BE-03 |
| WEB-04 | Gestionar solicitudes con comandos backend | EP-04 | F2 | S3 | 2026-10-05 -> 2026-10-16 | 5 | BE-04 |
| DB-10 | Versionar la aceptacion legal | EP-08 | F2 | S3 | 2026-10-05 -> 2026-10-16 | 3 | PO-05|DB-01 |
| WEB-11 | Publicar legales versionados | EP-08 | F2 | S3 | 2026-10-05 -> 2026-10-16 | 3 | PO-05|DB-10 |
| BE-14 | Crear el outbox transaccional | EP-09 | F2 | S3 | 2026-10-05 -> 2026-10-16 | 5 | BE-01|DB-09 |
| BE-05 | Iniciar el onboarding financiero del proveedor | EP-05 | F3 | S4 | 2026-10-19 -> 2026-10-30 | 8 | PO-02|BE-01|DB-05 |
| BE-06 | Crear el checkout en CLP | EP-05 | F3 | S4 | 2026-10-19 -> 2026-10-30 | 8 | BE-03|BE-05 |
| BE-07a | Webhook de pago: validar la firma | EP-05 | F3 | S4 | 2026-10-19 -> 2026-10-30 | 5 | BE-06|DB-06 |
| BE-07b | Webhook de pago: deduplicar y ordenar | EP-05 | F3 | S4 | 2026-10-19 -> 2026-10-30 | 5 | BE-07a |
| BE-07c | Webhook de pago: converger el estado | EP-05 | F3 | S4 | 2026-10-19 -> 2026-10-30 | 3 | BE-07b |
| DB-05 | Crear el ledger de pagos en CLP | EP-05 | F3 | S4 | 2026-10-19 -> 2026-10-30 | 8 | DB-04|PO-02 |
| DB-06 | Persistir eventos de pago idempotentes | EP-05 | F3 | S4 | 2026-10-19 -> 2026-10-30 | 5 | DB-05 |
| MOB-05 | Pagar desde el movil | EP-05 | F3 | S4 | 2026-10-19 -> 2026-10-30 | 8 | MOB-04|BE-06 |
| WEB-05 | Implementar el checkout web | EP-05 | F3 | S4 | 2026-10-19 -> 2026-10-30 | 8 | BE-06 |
| MOB-06 | Gestionar solicitudes como proveedor en movil | EP-04 | F3 | S5 | 2026-11-02 -> 2026-11-13 | 8 | MOB-02|BE-04 |
| BE-08 | Conciliar pagos con el PSP | EP-05 | F3 | S5 | 2026-11-02 -> 2026-11-13 | 8 | BE-07c |
| MOB-11 | Consultar onboarding y netos en movil | EP-05 | F4 | S5 | 2026-11-02 -> 2026-11-13 | 5 | BE-05|BE-08|MOB-06 |
| QA-03a | Caos de pagos: webhooks duplicados | EP-05 | F3 | S5 | 2026-11-02 -> 2026-11-13 | 5 | BE-07c |
| QA-03b | Caos de pagos: eventos fuera de orden | EP-05 | F3 | S5 | 2026-11-02 -> 2026-11-13 | 5 | BE-07c |
| QA-03c | Caos de pagos: timeout y reintento | EP-05 | F3 | S5 | 2026-11-02 -> 2026-11-13 | 3 | BE-08 |
| WEB-06 | Mostrar onboarding y pagos del proveedor | EP-05 | F3 | S5 | 2026-11-02 -> 2026-11-13 | 5 | BE-05|BE-08 |
| DB-07 | Modelar la confirmacion de termino | EP-06 | F4 | S5 | 2026-11-02 -> 2026-11-13 | 5 | DB-05 |
| DB-08 | Modelar casos y hold financiero | EP-07 | F4 | S5 | 2026-11-02 -> 2026-11-13 | 8 | DB-05|PO-04 |
| BE-20 | Plantillas de notificaciones transaccionales | EP-09 | F3 | S5 | 2026-11-02 -> 2026-11-13 | 3 | BE-14 |
| MOB-10 | Recibir push con deep links | EP-09 | F3 | S5 | 2026-11-02 -> 2026-11-13 | 5 | BE-14|MOB-02 |
| BE-09 | Ejecutar reembolsos seguros | EP-05 | F4 | S6 | 2026-11-16 -> 2026-11-27 | 8 | BE-07c|DB-08 |
| BE-10 | Solicitar la confirmacion de termino | EP-06 | F4 | S6 | 2026-11-16 -> 2026-11-27 | 8 | DB-07|BE-04 |
| BE-11a | Validar el codigo de termino (OTP) | EP-06 | F4 | S6 | 2026-11-16 -> 2026-11-27 | 5 | BE-10 |
| MOB-08 | Ingresar el codigo en movil (proveedor) | EP-06 | F4 | S6 | 2026-11-16 -> 2026-11-27 | 5 | MOB-06|BE-11a |
| BE-12 | Abrir un caso asociado al servicio | EP-07 | F4 | S6 | 2026-11-16 -> 2026-11-27 | 8 | DB-08|BE-01 |
| BE-13 | Resolver la incidencia con trazabilidad | EP-07 | F4 | S6 | 2026-11-16 -> 2026-11-27 | 8 | BE-09|BE-12 |
| MOB-09 | Adjuntar evidencia y seguir el caso en movil | EP-07 | F4 | S6 | 2026-11-16 -> 2026-11-27 | 8 | BE-12|MOB-02 |
| WEB-09 | Crear y seguir una incidencia | EP-07 | F4 | S6 | 2026-11-16 -> 2026-11-27 | 8 | BE-12 |
| BE-15 | Cancelacion con reembolso por cliente o proveedor | EP-05 | F4 | S7 | 2026-11-30 -> 2026-12-11 | 5 | BE-09 |
| BE-11b | Bloquear la liberacion si hay hold | EP-06 | F4 | S7 | 2026-11-30 -> 2026-12-11 | 3 | BE-11a|DB-08 |
| BE-11c | Liberar fondos de forma idempotente | EP-06 | F4 | S7 | 2026-11-30 -> 2026-12-11 | 5 | BE-11b |
| BE-16 | Validar la resena server-side | EP-06 | F4 | S7 | 2026-11-30 -> 2026-12-11 | 3 | BE-11c |
| MOB-07 | Confirmar termino en movil (cliente) | EP-06 | F4 | S7 | 2026-11-30 -> 2026-12-11 | 8 | MOB-05|BE-11a |
| WEB-07 | Mostrar el codigo o confirmar directamente (cliente) | EP-06 | F4 | S7 | 2026-11-30 -> 2026-12-11 | 5 | BE-10|BE-11a |
| WEB-08 | Ingresar el codigo de termino (proveedor) | EP-06 | F4 | S7 | 2026-11-30 -> 2026-12-11 | 5 | BE-11a |
| WEB-10 | Gestionar pagos e incidencias (admin) | EP-07 | F4 | S7 | 2026-11-30 -> 2026-12-11 | 8 | BE-08|BE-13 |
| WEB-13 | Suspender usuarios y moderar servicios (admin) | EP-07 | F4 | S7 | 2026-11-30 -> 2026-12-11 | 5 | BE-13 |
| MOB-12 | Comportamiento con conectividad degradada | EP-10 | F4 | S7 | 2026-11-30 -> 2026-12-11 | 5 | MOB-05 |
| QA-04 | Crear el E2E web por actor | EP-11 | F4 | S7 | 2026-11-30 -> 2026-12-11 | 8 | WEB-09 |
| WEB-16 | Resenar una contratacion confirmada | EP-06 | F4 | S8 | 2026-12-14 -> 2026-12-25 | 2 | BE-16 |
| MOB-13 | Builds de tienda, deep links y hardening | EP-10 | F5 | S8 | 2026-12-14 -> 2026-12-25 | 8 | MOB-07|MOB-08|MOB-09 |
| QA-05 | Crear el E2E movil critico | EP-10 | F5 | S8 | 2026-12-14 -> 2026-12-25 | 8 | MOB-07|MOB-09|PO-06 |
| WEB-12 | Estados vacios/error y accesibilidad transversal | EP-11 | F4 | S8 | 2026-12-14 -> 2026-12-25 | 5 | WEB-05 |
| BE-21 | Hardening del backend: rate limits y alertas de payout | EP-11 | F5 | S9 | 2026-12-28 -> 2027-01-08 | 5 | QA-09 |
| QA-06 | Ejecutar la revision de seguridad prepiloto | EP-11 | F5 | S9 | 2026-12-28 -> 2027-01-08 | 8 | QA-02|QA-03c |
| QA-09 | Observabilidad: logs estructurados y alertas | EP-11 | F5 | S9 | 2026-12-28 -> 2027-01-08 | 5 | BE-08|BE-11c |
| PO-07 | Tablero de metricas del piloto | EP-12 | F5 | S9 | 2026-12-28 -> 2027-01-08 | 3 | QA-08 |
| QA-07 | Validar los runbooks operativos | EP-12 | F5 | S9 | 2026-12-28 -> 2027-01-08 | 5 | BE-08|BE-09|BE-13 |
| QA-08 | Ejecutar UAT y el gate del piloto | EP-12 | F5 | S9 | 2026-12-28 -> 2027-01-08 | 5 | WEB-10|MOB-11 |

## Carta Gantt (Mermaid) - forecast por sprint

Se replanifica en cada Sprint Planning; las barras son la ventana del sprint asignado.

```mermaid
gantt
    dateFormat  YYYY-MM-DD
    axisFormat  %d/%m
    title HogarListo MVP Chile - plan de sprints
    section S1 2026-09-07-2026-09-18
    BE-01 BE (5) :be01, 2026-09-07, 10d
    DB-01 DB (8) :db01, 2026-09-07, 10d
    DB-02 DB (8) :db02, 2026-09-07, 10d
    PO-01 PRODUCT (3) :po01, 2026-09-07, 10d
    QA-02 QA (8) :qa02, 2026-09-07, 10d
    DB-04 DB (8) :db04, 2026-09-07, 10d
    PO-02 PRODUCT (8) :po02, 2026-09-07, 10d
    PO-03 PRODUCT (5) :po03, 2026-09-07, 10d
    PO-05 PRODUCT (5) :po05, 2026-09-07, 10d
    section S2 2026-09-21-2026-10-02
    BE-17 BE (3) :be17, 2026-09-21, 10d
    DB-09 DB (5) :db09, 2026-09-21, 10d
    MOB-01 MOBILE (5) :mob01, 2026-09-21, 10d
    PO-06 PRODUCT (2) :po06, 2026-09-21, 10d
    QA-01 QA (5) :qa01, 2026-09-21, 10d
    WEB-01 WEB (5) :web01, 2026-09-21, 10d
    BE-02 BE (5) :be02, 2026-09-21, 10d
    DB-11 DB (5) :db11, 2026-09-21, 10d
    MOB-02 MOBILE (5) :mob02, 2026-09-21, 10d
    BE-19 BE (3) :be19, 2026-09-21, 10d
    DB-03 DB (3) :db03, 2026-09-21, 10d
    BE-03 BE (8) :be03, 2026-09-21, 10d
    PO-04 PRODUCT (5) :po04, 2026-09-21, 10d
    section S3 2026-10-05-2026-10-16
    WEB-14 WEB (3) :web14, 2026-10-05, 10d
    MOB-03 MOBILE (8) :mob03, 2026-10-05, 10d
    WEB-02 WEB (3) :web02, 2026-10-05, 10d
    WEB-15 WEB (3) :web15, 2026-10-05, 10d
    BE-04 BE (8) :be04, 2026-10-05, 10d
    BE-18 BE (5) :be18, 2026-10-05, 10d
    MOB-04 MOBILE (8) :mob04, 2026-10-05, 10d
    WEB-03 WEB (5) :web03, 2026-10-05, 10d
    WEB-04 WEB (5) :web04, 2026-10-05, 10d
    DB-10 DB (3) :db10, 2026-10-05, 10d
    WEB-11 WEB (3) :web11, 2026-10-05, 10d
    BE-14 BE (5) :be14, 2026-10-05, 10d
    section S4 2026-10-19-2026-10-30
    BE-05 BE (8) :be05, 2026-10-19, 10d
    BE-06 BE (8) :be06, 2026-10-19, 10d
    BE-07a BE (5) :be07a, 2026-10-19, 10d
    BE-07b BE (5) :be07b, 2026-10-19, 10d
    BE-07c BE (3) :be07c, 2026-10-19, 10d
    DB-05 DB (8) :db05, 2026-10-19, 10d
    DB-06 DB (5) :db06, 2026-10-19, 10d
    MOB-05 MOBILE (8) :mob05, 2026-10-19, 10d
    WEB-05 WEB (8) :web05, 2026-10-19, 10d
    section S5 2026-11-02-2026-11-13
    MOB-06 MOBILE (8) :mob06, 2026-11-02, 10d
    BE-08 BE (8) :be08, 2026-11-02, 10d
    MOB-11 MOBILE (5) :mob11, 2026-11-02, 10d
    QA-03a QA (5) :qa03a, 2026-11-02, 10d
    QA-03b QA (5) :qa03b, 2026-11-02, 10d
    QA-03c QA (3) :qa03c, 2026-11-02, 10d
    WEB-06 WEB (5) :web06, 2026-11-02, 10d
    DB-07 DB (5) :db07, 2026-11-02, 10d
    DB-08 DB (8) :db08, 2026-11-02, 10d
    BE-20 BE (3) :be20, 2026-11-02, 10d
    MOB-10 MOBILE (5) :mob10, 2026-11-02, 10d
    section S6 2026-11-16-2026-11-27
    BE-09 BE (8) :be09, 2026-11-16, 10d
    BE-10 BE (8) :be10, 2026-11-16, 10d
    BE-11a BE (5) :be11a, 2026-11-16, 10d
    MOB-08 MOBILE (5) :mob08, 2026-11-16, 10d
    BE-12 BE (8) :be12, 2026-11-16, 10d
    BE-13 BE (8) :be13, 2026-11-16, 10d
    MOB-09 MOBILE (8) :mob09, 2026-11-16, 10d
    WEB-09 WEB (8) :web09, 2026-11-16, 10d
    section S7 2026-11-30-2026-12-11
    BE-15 BE (5) :be15, 2026-11-30, 10d
    BE-11b BE (3) :be11b, 2026-11-30, 10d
    BE-11c BE (5) :be11c, 2026-11-30, 10d
    BE-16 BE (3) :be16, 2026-11-30, 10d
    MOB-07 MOBILE (8) :mob07, 2026-11-30, 10d
    WEB-07 WEB (5) :web07, 2026-11-30, 10d
    WEB-08 WEB (5) :web08, 2026-11-30, 10d
    WEB-10 WEB (8) :web10, 2026-11-30, 10d
    WEB-13 WEB (5) :web13, 2026-11-30, 10d
    MOB-12 MOBILE (5) :mob12, 2026-11-30, 10d
    QA-04 QA (8) :qa04, 2026-11-30, 10d
    section S8 2026-12-14-2026-12-25
    WEB-16 WEB (2) :web16, 2026-12-14, 10d
    MOB-13 MOBILE (8) :mob13, 2026-12-14, 10d
    QA-05 QA (8) :qa05, 2026-12-14, 10d
    WEB-12 WEB (5) :web12, 2026-12-14, 10d
    section S9 2026-12-28-2027-01-08
    BE-21 BE (5) :be21, 2026-12-28, 10d
    QA-06 QA (8) :qa06, 2026-12-28, 10d
    QA-09 QA (5) :qa09, 2026-12-28, 10d
    PO-07 PRODUCT (3) :po07, 2026-12-28, 10d
    QA-07 QA (5) :qa07, 2026-12-28, 10d
    QA-08 QA (5) :qa08, 2026-12-28, 10d
    section Releases
    GATE-1 :milestone, gate1, 2026-09-18, 0d
    GATE-2 :milestone, gate2, 2026-11-13, 0d
    GATE-3 :milestone, gate3, 2026-12-11, 0d
    GATE-4 :milestone, gate4, 2026-12-25, 0d
    GATE-5 :milestone, gate5, 2027-01-08, 0d
```

## Como cargarlo en el gestor

- **Jira Free (recomendado):** ver la guia paso a paso en `11-import-jira.md` y el archivo `jira-import.csv`.
- **ClickUp Free:** `clickup-import.csv` sigue disponible; el plan gratis limita los campos personalizados, asi que conviene dejar solo `ID`, `Epic`, `Sprint`, `Story Points` y `Backlog Order` como campos y el resto en la descripcion.
- **GitHub Projects:** usar `jira-import.csv` como base; el campo *Iteration* mapea a `Sprint` y un campo numero a `Story Points`.
