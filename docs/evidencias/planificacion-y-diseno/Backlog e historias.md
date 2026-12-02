# Backlog e historias de usuario

Backlog operativo: **83 items** y **466 puntos**, en **12 epicas** (ver `09-epicas-e-hitos.md`) y **5 releases/hitos**.

Metodologia **Scrum**: 9 sprints de 2 semanas (S1-S9 = 18 semanas). Cada historia trae su `Sprint` y `Backlog Order` sugeridos; el plan de sprints esta en `10-plan-gantt.md`. El `Sprint`/orden es una propuesta: lo confirma el equipo en el Sprint Planning.

Importable desde `clickup-import.csv` (UTF-8 con BOM, una fila por item, columna `Parent` para la jerarquia epica -> historia).

Convencion de titulo: `[AMBIENTE] Verbo + resultado observable`. Cada historia incluye: historia de usuario, contexto, criterios Dado/Cuando/Entonces, notas tecnicas, subtareas, fuera de alcance, Definicion de Hecho y trazabilidad.

Prioridad derivada del riesgo: Critico -> Urgent, Alto -> High, Medio -> Normal, Bajo -> Low. El orden real del Product Backlog lo fija `Backlog Order`.

---

## EP-01 · Fundacion y entorno reproducible

**Resultado:** El entorno completo se levanta desde migraciones, la RLS negativa pasa para los cuatro actores y el CI bloquea regresiones.  
**Release/gate:** Gate 2 · **Sprints:** S1-S2 · **11 historias / 57 puntos**

### DB-01 — [DB] Recuperar y versionar el esquema actual

> Como sistema, quiero recuperar y versionar el esquema actual, para operar sobre un entorno reproducible y seguro.

- **Tipo:** Task · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S1 (2026-09-07 -> 2026-09-18) · **Release:** F0 · **Backlog Order:** 1 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-34
- **Depende de:** -

**Contexto.** No hay migraciones, seeds ni RLS en el repositorio; la base no es reproducible ni auditable, lo que bloquea toda mutacion segura.

**Criterios de aceptacion**
- Dado un entorno vacio Cuando se ejecuta supabase db reset Entonces se crean profiles, provider_profiles, categories, services, availability, bookings, reviews y legal_documents
- Dado el esquema recreado Cuando se revisan objetos Entonces cada tabla tiene PK, FKs indexadas, checks y timestamps
- Dado el seed minimo Cuando se aplica dos veces Entonces el resultado es identico y no crea datos falsos en produccion

**Notas tecnicas**
- Usar Supabase CLI; migracion baseline 20260816000100_baseline.sql
- Comparar contra las queries reales del frontend web/Capstone
- Ejecutar advisors y corregir criticos

**Subtareas**
- [ ] Inventariar proyecto Supabase remoto si existe
- [ ] Escribir migracion baseline con constraints e indices de FKs
- [ ] Crear seed de una vertical + documentos legales de prueba
- [ ] Registrar salida correcta de db reset
- [ ] Documentar procedimiento de recuperacion

**Fuera de alcance:** Datos de prueba en el entorno productivo; Tablas de pagos/soporte (van en sus epicas)

### PO-01 — [PRODUCT] Seleccionar y fijar la vertical inicial

> Como producto, quiero seleccionar y fijar la vertical inicial, para operar sobre un entorno reproducible y seguro.

- **Tipo:** Spike · **Puntos:** 3 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Producto
- **Sprint sugerido:** S1 (2026-09-07 -> 2026-09-18) · **Release:** F0 · **Backlog Order:** 2 · **Frente:** Producto/UX (0,5) · **RQ:** RQ-06
- **Depende de:** -

**Contexto.** Sin una vertical homogenea el catalogo se dispersa y las reglas de agenda, cancelacion y precio no se pueden estandarizar para el piloto.

**Criterios de aceptacion**
- Dado un conjunto de verticales candidatas Cuando producto evalua oferta reclutable, ticket, duracion y reglas Entonces se aprueba una unica categoria principal
- Dado la vertical elegida Cuando se listan sus subcategorias Entonces todas comparten reglas de agenda y cancelacion
- Dado el mercado objetivo Cuando se contacta oferta Entonces existen al menos cinco proveedores candidatos documentados

**Notas tecnicas**
- Decision registrada como ADR en docs/decisions/
- Alimenta el seed reproducible de DB-01 y el catalogo de EP-03

**Subtareas**
- [ ] Matriz de verticales con ticket, duracion y estacionalidad
- [ ] Entrevistas breves con 5+ proveedores
- [ ] ADR-000-vertical-inicial.md
- [ ] Definir reglas de cancelacion preliminares

**Fuera de alcance:** Expansion a multiples verticales; Segmentacion geografica fina

### DB-02 — [DB] Definir y activar RLS por actor

> Como sistema, quiero definir y activar RLS por actor, para operar sobre un entorno reproducible y seguro.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S1 (2026-09-07 -> 2026-09-18) · **Release:** F1 · **Backlog Order:** 3 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-32
- **Depende de:** DB-01

**Contexto.** Sin politicas RLS un cliente modificado puede leer o mutar reservas, pagos o casos ajenos (IDOR/BOLA).

**Criterios de aceptacion**
- Dado una tabla expuesta Cuando se consulta sin fila de pertenencia Entonces RLS niega el acceso
- Dado un update Cuando la politica evalua USING y WITH CHECK Entonces solo el propietario o rol autorizado puede escribir
- Dado pruebas negativas Cuando se ejecutan como visitante, cliente, proveedor y admin Entonces ningun actor ve datos que no le pertenecen

**Notas tecnicas**
- Politicas con (select auth.uid()); indices en columnas de pertenencia
- Funciones criticas fuera del esquema expuesto cuando corresponda

**Subtareas**
- [ ] Habilitar RLS en todas las tablas expuestas
- [ ] Escribir politicas de lectura publica solo de campos activos/publicos
- [ ] Escribir politicas de escritura restringidas a backend en tablas sensibles
- [ ] Crear archivo supabase/tests/rls_baseline.sql

**Fuera de alcance:** Tablas aun no creadas (se cubren al crearlas)

### QA-02 — [QA] Automatizar las pruebas de RLS

> Como sistema, quiero automatizar las pruebas de RLS, para operar sobre un entorno reproducible y seguro.

- **Tipo:** Task · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S1 (2026-09-07 -> 2026-09-18) · **Release:** F1 · **Backlog Order:** 5 · **Frente:** QA/Seguridad (0,5) · **RQ:** RQ-32
- **Depende de:** DB-02

**Contexto.** Hay que demostrar de forma repetible que ningun actor accede a datos ajenos, incluido Storage.

**Criterios de aceptacion**
- Dado cada tabla sensible Cuando corre la suite Entonces existe un caso de acceso positivo y uno negativo por actor
- Dado un id ajeno Cuando se consulta Entonces no se filtran filas ni columnas
- Dado un objeto de Storage privado Cuando lo pide quien no participa Entonces se niega

**Notas tecnicas**
- Pruebas SQL parametrizadas por rol; se integran al CI de QA-01
- Cubrir buckets ademas de tablas

**Subtareas**
- [ ] Fixtures por actor
- [ ] Casos positivos/negativos por tabla
- [ ] Casos de Storage
- [ ] Integrar al CI y reportar cobertura

**Fuera de alcance:** Pentest (QA-06)

### BE-01 — [BE] Crear la base segura de Edge Functions

> Como sistema, quiero crear la base segura de Edge Functions, para operar sobre un entorno reproducible y seguro.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S1 (2026-09-07 -> 2026-09-18) · **Release:** F1 · **Backlog Order:** 6 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-40
- **Depende de:** DB-01|DB-02

**Contexto.** Todas las funciones backend necesitan autenticacion, manejo de errores y correlacion consistentes antes de implementar comandos de dominio.

**Criterios de aceptacion**
- Dado cualquier Edge Function de comando Cuando llega una request Entonces el JWT se valida por defecto
- Dado un error interno Cuando se responde Entonces el mensaje no filtra secretos ni stack traces
- Dado una request Cuando se procesa Entonces lleva un correlation id que aparece en los logs

**Notas tecnicas**
- Modulos _shared/auth.ts, _shared/http.ts, _shared/idempotency.ts
- Logs estructurados sin PII

**Subtareas**
- [ ] Implementar validacion de JWT compartida
- [ ] Implementar envelope de error uniforme
- [ ] Implementar correlation id y logger
- [ ] Plantilla de funcion de comando

**Fuera de alcance:** Logica de negocio concreta

### DB-09 — [DB] Crear eventos de auditoria append-only

> Como sistema, quiero crear eventos de auditoria append-only, para operar sobre un entorno reproducible y seguro.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Sistema
- **Sprint sugerido:** S2 (2026-09-21 -> 2026-10-02) · **Release:** F1 · **Backlog Order:** 8 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-35
- **Depende de:** DB-01

**Contexto.** Las acciones sensibles (dinero, resoluciones, confirmaciones) necesitan una bitacora inmutable para reconstruir que paso y quien lo hizo.

**Criterios de aceptacion**
- Dado un evento de auditoria Cuando un cliente intenta update o delete Entonces la operacion es rechazada
- Dado una accion critica Cuando se registra Entonces incluye actor_id, actor_kind, aggregate_type, aggregate_id, event_type, metadata y created_at
- Dado la metadata Cuando se inspecciona Entonces no contiene secretos ni PII sensible

**Notas tecnicas**
- Tabla audit_events append-only; insert por funciones backend
- Consumida por EP-05, EP-06 y EP-07

**Subtareas**
- [ ] Crear migracion de audit_events
- [ ] Politica que solo permite INSERT
- [ ] Helper de escritura en supabase/functions/_shared/
- [ ] Prueba de inmutabilidad

**Fuera de alcance:** Visor de auditoria en admin (va en WEB-10)

### MOB-01 — [MOBILE] Crear el proyecto Expo propio

> Como sistema, quiero crear el proyecto Expo propio, para operar sobre un entorno reproducible y seguro.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Sistema
- **Sprint sugerido:** S2 (2026-09-21 -> 2026-10-02) · **Release:** F1 · **Backlog Order:** 10 · **Frente:** Movil (1,0) · **RQ:** RQ-38
- **Depende de:** BE-01

**Contexto.** La carpeta app esta vacia; se necesita una base nativa mantenible para iOS y Android que comparta contratos con la web sin reutilizar su UI.

**Criterios de aceptacion**
- Dado el proyecto Cuando se inspecciona Entonces usa React Native/Expo con Expo Router y no un WebView como app principal
- Dado la configuracion Cuando se revisa Entonces hay entornos (dev/staging/prod), eas.json y CI que compila
- Dado la app Cuando arranca Entonces navegacion base y design tokens estan configurados

**Notas tecnicas**
- Compartir tipos, esquemas Zod puros, cliente API y tokens semanticos; no componentes DOM
- SecureStore para sesion

**Subtareas**
- [ ] Inicializar Expo + TypeScript + Expo Router
- [ ] Configurar entornos y eas.json
- [ ] Pipeline CI de build
- [ ] Tema y tokens semanticos
- [ ] Estructura de carpetas de features

**Fuera de alcance:** Pantallas de negocio; Publicacion en tiendas (EP-10)

### QA-01 — [QA] Crear el CI minimo

> Como sistema, quiero crear el CI minimo, para operar sobre un entorno reproducible y seguro.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Sistema
- **Sprint sugerido:** S2 (2026-09-21 -> 2026-10-02) · **Release:** F1 · **Backlog Order:** 12 · **Frente:** QA/Seguridad (0,5) · **RQ:** RQ-36
- **Depende de:** DB-01

**Contexto.** No hay lint, unitarias ni pipeline; las rutas financieras y de RLS no tienen red de seguridad.

**Criterios de aceptacion**
- Dado un push o PR Cuando corre CI Entonces ejecuta lint, typecheck, build y unitarias
- Dado las migraciones Cuando corre CI Entonces se aplican desde cero sin error
- Dado un fallo de cualquier etapa Cuando termina CI Entonces el merge queda bloqueado

**Notas tecnicas**
- .github/workflows/ci.yml o equivalente del repo real
- Vitest minimo para dominio y validadores

**Subtareas**
- [ ] Configurar workflow con etapas
- [ ] Anadir script de unitarias (Vitest)
- [ ] Aplicar migraciones en CI
- [ ] Regla de proteccion de rama

**Fuera de alcance:** E2E (van en QA-04/QA-05); Cobertura exhaustiva

### WEB-01 — [WEB] Actualizar dependencias y dividir el bundle

> Como sistema, quiero actualizar dependencias y dividir el bundle, para operar sobre un entorno reproducible y seguro.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Sistema
- **Sprint sugerido:** S2 (2026-09-21 -> 2026-10-02) · **Release:** F1 · **Backlog Order:** 13 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-70
- **Depende de:** -

**Contexto.** npm audit reporta 3 vulnerabilidades altas y 3 moderadas y el bundle principal (611 kB) supera el limite de Vite por carga estatica de todas las paginas.

**Criterios de aceptacion**
- Dado npm audit Cuando se ejecuta tras la actualizacion Entonces no quedan vulnerabilidades altas conocidas sin plan documentado
- Dado la app Cuando se navega entre areas publica, autenticada y admin Entonces cada area carga su chunk por lazy loading
- Dado la rama Cuando corre CI Entonces build y tsc --noEmit pasan

**Notas tecnicas**
- Actualizar en incrementos compatibles (Vite/PostCSS/React Router); no audit fix --force
- Eliminar zustand si sigue sin uso

**Subtareas**
- [ ] Agrupar y subir dependencias con typecheck/build entre grupos
- [ ] Implementar React.lazy por area de rutas
- [ ] Medir tamano del bundle antes/despues
- [ ] Quitar dependencias muertas

**Fuera de alcance:** Reescritura de UI; Migracion de framework

### BE-17 — [BE] Endurecer registro: rate-limit y consentimiento

> Como sistema, quiero endurecer registro: rate-limit y consentimiento, para operar sobre un entorno reproducible y seguro.

- **Tipo:** Story · **Puntos:** 3 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Sistema
- **Sprint sugerido:** S2 (2026-09-21 -> 2026-10-02) · **Release:** F1 · **Backlog Order:** 14 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-01
- **Depende de:** BE-01

**Contexto.** El registro y la recuperacion de clave carecen de limites de tasa y de registro de consentimiento previo al cobro.

**Criterios de aceptacion**
- Dado multiples intentos de registro o reset desde una IP Cuando se supera el umbral Entonces la funcion responde 429 sin revelar si el correo existe
- Dado un alta de cuenta Cuando se completa Entonces se registra la version de terminos aceptada (enlaza DB-10)
- Dado un intento de enumeracion Cuando falla el login Entonces el error es generico

**Notas tecnicas**
- Rate-limit por IP y por identificador; ventana configurable
- Coordinar con PO-05 el momento exacto de captura del consentimiento

**Subtareas**
- [ ] Implementar rate-limit en auth endpoints
- [ ] Registrar consentimiento en el alta
- [ ] Mensajes de error genericos
- [ ] Pruebas de limite y de no-enumeracion

**Fuera de alcance:** MFA / biometria; Verificacion de identidad avanzada

### PO-06 — [PRODUCT] Spike: herramienta E2E movil (Maestro vs Detox)

> Como sistema, quiero spike: herramienta E2E movil (Maestro vs Detox), para operar sobre un entorno reproducible y seguro.

- **Tipo:** Spike · **Puntos:** 2 · **Prioridad:** Normal · **Riesgo:** Medio · **Actor:** Sistema
- **Sprint sugerido:** S2 (2026-09-21 -> 2026-10-02) · **Release:** F1 · **Backlog Order:** 16 · **Frente:** Producto/UX (0,5) · **RQ:** RQ-37
- **Depende de:** MOB-01

**Contexto.** La estrategia E2E movil no esta decidida y condiciona QA-05 y el pipeline de la app.

**Criterios de aceptacion**
- Dado Maestro y Detox Cuando se prueban sobre el scaffolding Entonces se compara setup, velocidad, CI y soporte de deep links/push
- Dado la comparacion Cuando termina Entonces se elige una herramienta y se documenta la razon

**Notas tecnicas**
- Decision como ADR; condiciona QA-05 y EP-10

**Subtareas**
- [ ] Prototipar un test con cada herramienta
- [ ] Medir tiempo en CI
- [ ] ADR-002-e2e-movil.md

**Fuera de alcance:** Implementar la suite completa (QA-05)

---

## EP-02 · Identidad y cuentas

**Resultado:** Registro/login/recuperacion endurecidos, cuenta unica cliente/proveedor y activacion de proveedor atomica y auditable.  
**Release/gate:** Gate 2 · **Sprints:** S2-S3 · **4 historias / 18 puntos**

### BE-02 — [BE] Activar proveedor de forma atomica

> Como proveedor, quiero activar proveedor de forma atomica, para usar una cuenta unica confiable como cliente o proveedor.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Proveedor
- **Sprint sugerido:** S2 (2026-09-21 -> 2026-10-02) · **Release:** F1 · **Backlog Order:** 7 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-02
- **Depende de:** BE-01

**Contexto.** La activacion actual hace dos escrituras separadas (flag is_provider y creacion de perfil); si la segunda falla queda un estado parcial.

**Criterios de aceptacion**
- Dado un usuario que activa modo proveedor Cuando la operacion corre Entonces flag y provider_profile se crean en una unica transaccion
- Dado un reintento Cuando se repite la llamada Entonces no se duplica el perfil
- Dado otro usuario Cuando intenta activar una cuenta ajena Entonces RLS/funcion lo impide

**Notas tecnicas**
- RPC transaccional con search_path seguro y permisos minimos
- Revocar EXECUTE publico innecesario
- migracion 20260816000300_activate_provider_rpc.sql

**Subtareas**
- [ ] Escribir prueba de fallo parcial
- [ ] Implementar funcion transaccional
- [ ] Ajustar el cliente a una unica llamada
- [ ] Prueba de idempotencia

**Fuera de alcance:** Onboarding financiero (BE-05); Verificacion de antecedentes

### DB-11 — [DB] Asegurar Storage y datos de contacto

> Como sistema, quiero asegurar Storage y datos de contacto, para usar una cuenta unica confiable como cliente o proveedor.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Sistema
- **Sprint sugerido:** S2 (2026-09-21 -> 2026-10-02) · **Release:** F1 · **Backlog Order:** 9 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-33
- **Depende de:** DB-01|DB-02

**Contexto.** Los buckets se usan como publicos desde el cliente sin limites de MIME/tamano ni RLS; los datos de contacto no tienen restricciones.

**Criterios de aceptacion**
- Dado un bucket de avatares/evidencias Cuando se configura Entonces tiene politicas RLS por propietario y limites de MIME/tamano
- Dado una evidencia privada Cuando se sirve Entonces usa signed URL con expiracion
- Dado un telefono en DB Cuando se inserta Entonces un check valida el formato E.164 chileno

**Notas tecnicas**
- Rutas por caso/usuario; separar bucket publico de privado
- Consumido por WEB-14 y MOB-09

**Subtareas**
- [ ] Definir buckets y politicas
- [ ] Constraints de formato de contacto
- [ ] Helper de signed URLs
- [ ] Prueba de acceso cruzado a Storage

**Fuera de alcance:** CDN / transformaciones de imagen

### MOB-02 — [MOBILE] Autenticar con sesion segura en movil

> Como cliente, quiero autenticar con sesion segura en movil, para usar una cuenta unica confiable como cliente o proveedor.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Cliente
- **Sprint sugerido:** S2 (2026-09-21 -> 2026-10-02) · **Release:** F1 · **Backlog Order:** 11 · **Frente:** Movil (1,0) · **RQ:** RQ-01
- **Depende de:** MOB-01

**Contexto.** La app necesita login sin exponer el token y con recuperacion por deep link, compartiendo el mismo backend que la web.

**Criterios de aceptacion**
- Dado un login exitoso Cuando se guarda la sesion Entonces usa SecureStore y nunca AsyncStorage plano
- Dado un logout Cuando se ejecuta Entonces se limpian sesion y datos locales sensibles
- Dado un enlace de recuperacion Cuando se abre desde el correo Entonces la app navega a la pantalla correcta

**Notas tecnicas**
- Supabase JS solo para Auth y lecturas permitidas por RLS
- Redactar PII/tokens de crash reports

**Subtareas**
- [ ] Integrar Supabase Auth
- [ ] Almacenamiento en SecureStore
- [ ] Flujo de recuperacion con deep link
- [ ] Limpieza en logout

**Fuera de alcance:** Biometria obligatoria; Registro social

### WEB-14 — [WEB] Perfil de cliente y proveedor con validacion chilena

> Como cliente, quiero perfil de cliente y proveedor con validacion chilena, para usar una cuenta unica confiable como cliente o proveedor.

- **Tipo:** Story · **Puntos:** 3 · **Prioridad:** Normal · **Riesgo:** Medio · **Actor:** Cliente
- **Sprint sugerido:** S3 (2026-10-05 -> 2026-10-16) · **Release:** F2 · **Backlog Order:** 27 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-03
- **Depende de:** BE-02

**Contexto.** Los perfiles no validan telefono chileno ni aplican politicas de Storage para avatares; el perfil publico del proveedor carece de estado y cobertura.

**Criterios de aceptacion**
- Dado un telefono Cuando el usuario lo guarda Entonces se valida formato chileno (+56 9 XXXX XXXX)
- Dado un avatar Cuando se sube Entonces respeta limites de MIME y tamano
- Dado el perfil publico del proveedor Cuando se muestra Entonces incluye bio, ciudad, servicios, rating y estado de habilitacion

**Notas tecnicas**
- Reglas de Storage definidas en DB-11
- Zod schema compartido con movil

**Subtareas**
- [ ] Schema de validacion de telefono
- [ ] UI de perfil cliente
- [ ] UI de perfil publico proveedor
- [ ] Subida de avatar con limites

**Fuera de alcance:** Moderacion de contenido (WEB-13); KYC

---

## EP-03 · Catalogo y vertical

**Resultado:** Vertical unica fijada, precios en CLP enteros, catalogo indexado con estados vacio/error y paridad movil.  
**Release/gate:** Gate 2 · **Sprints:** S2-S3 · **5 historias / 20 puntos**

### DB-03 — [DB] Indexar el catalogo y sus relaciones

> Como visitante, quiero indexar el catalogo y sus relaciones, para encontrar servicios de la vertical con precios claros en CLP.

- **Tipo:** Task · **Puntos:** 3 · **Prioridad:** Normal · **Riesgo:** Medio · **Actor:** Visitante
- **Sprint sugerido:** S2 (2026-09-21 -> 2026-10-02) · **Release:** F1 · **Backlog Order:** 15 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-07
- **Depende de:** DB-01

**Contexto.** La consulta principal del catalogo no tiene indices por categoria y estado activo; el plan puede degradarse con volumen.

**Criterios de aceptacion**
- Dado las FKs del dominio de catalogo Cuando se revisan Entonces todas tienen indice cubriente
- Dado la query de servicios activos por categoria Cuando se hace EXPLAIN Entonces usa un plan razonable con indice
- Dado services Cuando se filtra por proveedor y is_active Entonces existe indice compuesto

**Notas tecnicas**
- Indices sugeridos: services(category_id,is_active,created_at desc); services(provider_id,is_active)

**Subtareas**
- [ ] Crear migracion de indices
- [ ] EXPLAIN antes/despues
- [ ] Documentar en el ADR de rendimiento

**Fuera de alcance:** Busqueda full-text; Recomendaciones

### MOB-03 — [MOBILE] Explorar el catalogo nativo

> Como visitante, quiero explorar el catalogo nativo, para encontrar servicios de la vertical con precios claros en CLP.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Normal · **Riesgo:** Medio · **Actor:** Visitante
- **Sprint sugerido:** S3 (2026-10-05 -> 2026-10-16) · **Release:** F2 · **Backlog Order:** 19 · **Frente:** Movil (1,0) · **RQ:** RQ-07
- **Depende de:** MOB-01|DB-03

**Contexto.** El visitante quiere buscar servicios desde una experiencia movil rapida y con precios CLP.

**Criterios de aceptacion**
- Dado la pantalla de catalogo Cuando se usa Entonces lista y filtros son componentes nativos, no WebView
- Dado un precio Cuando se muestra Entonces esta en CLP
- Dado cache local Cuando el usuario actua Entonces no se confirma ninguna accion sobre datos obsoletos

**Notas tecnicas**
- TanStack Query; cache breve solo de catalogo
- Sin encolar acciones sensibles

**Subtareas**
- [ ] Lista y filtros nativos
- [ ] Detalle de servicio/proveedor
- [ ] Integrar formato CLP
- [ ] Manejo de cache y refresco

**Fuera de alcance:** Reserva (MOB-04)

### BE-19 — [BE] Migrar la moneda a CLP entero

> Como sistema, quiero migrar la moneda a CLP entero, para encontrar servicios de la vertical con precios claros en CLP.

- **Tipo:** Task · **Puntos:** 3 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Sistema
- **Sprint sugerido:** S2 (2026-09-21 -> 2026-10-02) · **Release:** F2 · **Backlog Order:** 25 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-15
- **Depende de:** DB-01

**Contexto.** El codigo usa price_cop; el MVP es Chile/CLP y los montos deben ser enteros positivos sin flotantes ni tipo money.

**Criterios de aceptacion**
- Dado un precio Cuando se almacena Entonces es entero positivo con currency = 'CLP'
- Dado 15990 Cuando se formatea Entonces se muestra como $15.990 sin decimales
- Dado datos existentes Cuando se migran Entonces solo tras validar el origen real de los valores

**Notas tecnicas**
- migracion 20260816000200_currency_clp.sql; helper formatClp(amount)
- Actualizar DTO, formularios y textos

**Subtareas**
- [ ] Prueba de formato CLP
- [ ] Migracion de columna y datos
- [ ] Actualizar DTOs y schemas Zod
- [ ] Actualizar textos de UI

**Fuera de alcance:** Multi-moneda; Reglas tributarias internacionales

### WEB-02 — [WEB] Mostrar precios y textos en CLP

> Como visitante, quiero mostrar precios y textos en CLP, para encontrar servicios de la vertical con precios claros en CLP.

- **Tipo:** Story · **Puntos:** 3 · **Prioridad:** Normal · **Riesgo:** Medio · **Actor:** Visitante
- **Sprint sugerido:** S3 (2026-10-05 -> 2026-10-16) · **Release:** F2 · **Backlog Order:** 26 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-15
- **Depende de:** DB-03|BE-19

**Contexto.** El visitante chileno debe entender los precios en su moneda; hoy aparece COP.

**Criterios de aceptacion**
- Dado cualquier pantalla con precio Cuando se renderiza Entonces no aparece COP en ningun lugar
- Dado un monto Cuando se formatea Entonces usa separador de miles y sin decimales
- Dado filtros de precio Cuando se usan Entonces operan sobre valores CLP consistentes

**Notas tecnicas**
- Usa formatClp() compartido

**Subtareas**
- [ ] Reemplazar formato en tarjetas y detalle
- [ ] Ajustar filtros de precio
- [ ] Revisar textos y placeholders

**Fuera de alcance:** Cambios de layout

### WEB-15 — [WEB] Catalogo: paginacion, estados vacio y error

> Como visitante, quiero catalogo: paginacion, estados vacio y error, para encontrar servicios de la vertical con precios claros en CLP.

- **Tipo:** Story · **Puntos:** 3 · **Prioridad:** Normal · **Riesgo:** Medio · **Actor:** Visitante
- **Sprint sugerido:** S3 (2026-10-05 -> 2026-10-16) · **Release:** F2 · **Backlog Order:** 28 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-07
- **Depende de:** DB-03

**Contexto.** El catalogo no pagina ni maneja estados vacio/error de forma accesible.

**Criterios de aceptacion**
- Dado muchos resultados Cuando se navega Entonces hay paginacion o scroll infinito con limite
- Dado una busqueda sin resultados Cuando termina Entonces se muestra un estado vacio con accion
- Dado un fallo de red Cuando ocurre Entonces se muestra error con reintento y sin romper la pagina

**Notas tecnicas**
- React Query con placeholderData; foco accesible al cambiar pagina

**Subtareas**
- [ ] Implementar paginacion
- [ ] Estados vacio/error/carga
- [ ] Pruebas de accesibilidad basicas

**Fuera de alcance:** Faceted search

---

## EP-04 · Reserva y agenda

**Resultado:** Disponibilidad sin solapamiento, reserva idempotente y transiciones de contratacion validadas server-side por actor.  
**Release/gate:** Gate 2 · **Sprints:** S1-S5 · **8 historias / 55 puntos**

### DB-04 — [DB] Modelar reserva y slots atomicos

> Como cliente, quiero modelar reserva y slots atomicos, para reservar y gestionar contrataciones sin estados inconsistentes.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S1 (2026-09-07 -> 2026-09-18) · **Release:** F1 · **Backlog Order:** 4 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-10
- **Depende de:** DB-01|DB-02

**Contexto.** La creacion de bookings no garantiza exclusion de horarios ni un unico ganador ante concurrencia.

**Criterios de aceptacion**
- Dado dos reservas incompatibles Cuando se intentan crear Entonces solo una persiste
- Dado un timestamp de reserva Cuando se guarda Entonces incluye zona horaria
- Dado creacion concurrente sobre el mismo slot Cuando ocurre Entonces hay exactamente un ganador

**Notas tecnicas**
- Constraint de exclusion o unique parcial; transaccion corta
- Indices bookings(client_id,scheduled_at desc) y bookings(provider_id,status,scheduled_at)

**Subtareas**
- [ ] Modelar tabla y constraints de exclusion
- [ ] Timestamps con tz
- [ ] Prueba de concurrencia
- [ ] Indices operativos

**Fuera de alcance:** Pago (EP-05)

### BE-03 — [BE] Crear reserva idempotente

> Como cliente, quiero crear reserva idempotente, para reservar y gestionar contrataciones sin estados inconsistentes.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S2 (2026-09-21 -> 2026-10-02) · **Release:** F2 · **Backlog Order:** 17 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-10
- **Depende de:** DB-04|BE-01

**Contexto.** La reserva debe derivar monto y proveedor en el servidor y no duplicarse si el cliente repite la peticion.

**Criterios de aceptacion**
- Dado una solicitud de reserva Cuando se procesa Entonces monto y proveedor se derivan server-side, nunca del cliente
- Dado la misma idempotency key Cuando se reenvia Entonces no se crea una segunda reserva
- Dado un slot Cuando se reserva Entonces la validacion ocurre dentro de una transaccion

**Notas tecnicas**
- Funcion booking-command; _shared/idempotency.ts
- Llamadas externas fuera de locks

**Subtareas**
- [ ] Prueba de unicidad por idempotency key
- [ ] Derivacion server-side de monto/proveedor
- [ ] Reserva de slot transaccional
- [ ] Reemplazar creacion directa en el frontend

**Fuera de alcance:** Checkout (BE-06)

### BE-04 — [BE] Controlar transiciones de contratacion por actor

> Como proveedor, quiero controlar transiciones de contratacion por actor, para reservar y gestionar contrataciones sin estados inconsistentes.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Proveedor
- **Sprint sugerido:** S3 (2026-10-05 -> 2026-10-16) · **Release:** F2 · **Backlog Order:** 18 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-13
- **Depende de:** BE-03

**Contexto.** updateBookingStatus valida en TypeScript y escribe directo a la tabla; un cliente modificado puede saltar estados.

**Criterios de aceptacion**
- Dado un comando de transicion Cuando llega Entonces el backend valida actor y expected_status en una operacion atomica
- Dado una transicion invalida Cuando se intenta Entonces responde conflicto (409) sin mutar
- Dado dos comandos concurrentes Cuando compiten Entonces solo uno gana y el otro recibe conflicto

**Notas tecnicas**
- Maquina de estados requested->accepted->in_progress->completion_requested->completed; salidas rejected/cancelled
- supabase/tests/booking_transitions.sql

**Subtareas**
- [ ] Pruebas de transiciones permitidas/prohibidas por actor
- [ ] Comparacion atomica de expected_status
- [ ] Autorizacion por actor
- [ ] Prueba de concurrencia
- [ ] Reemplazar updates directos del frontend

**Fuera de alcance:** Pago y confirmacion

### MOB-04 — [MOBILE] Reservar desde el movil

> Como cliente, quiero reservar desde el movil, para reservar y gestionar contrataciones sin estados inconsistentes.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Cliente
- **Sprint sugerido:** S3 (2026-10-05 -> 2026-10-16) · **Release:** F2 · **Backlog Order:** 20 · **Frente:** Movil (1,0) · **RQ:** RQ-10
- **Depende de:** MOB-02|BE-03

**Contexto.** El cliente quiere elegir fecha y enviar una solicitud desde el telefono con la disponibilidad al dia.

**Criterios de aceptacion**
- Dado la pantalla de reserva Cuando se abre Entonces la disponibilidad se refresca desde el backend
- Dado un doble toque o reintento Cuando ocurre Entonces no se crea una reserva duplicada
- Dado una reserva creada Cuando se ve el detalle Entonces el timeline muestra el estado remoto

**Notas tecnicas**
- Reutiliza contrato de BE-03; idempotency key generada en cliente

**Subtareas**
- [ ] UI de seleccion de fecha/slot
- [ ] Llamada idempotente
- [ ] Timeline de contratacion
- [ ] Manejo de errores de red

**Fuera de alcance:** Checkout (MOB-05)

### BE-18 — [BE] Disponibilidad sin solapamiento y con zona horaria

> Como proveedor, quiero disponibilidad sin solapamiento y con zona horaria, para reservar y gestionar contrataciones sin estados inconsistentes.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** Normal · **Riesgo:** Medio · **Actor:** Proveedor
- **Sprint sugerido:** S3 (2026-10-05 -> 2026-10-16) · **Release:** F2 · **Backlog Order:** 22 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-09
- **Depende de:** DB-04

**Contexto.** Los slots semanales del proveedor pueden solaparse y no manejan zona horaria ni bloqueo por reserva existente.

**Criterios de aceptacion**
- Dado dos franjas que se solapan Cuando el proveedor las guarda Entonces la operacion se rechaza
- Dado una franja Cuando se interpreta Entonces usa la zona horaria del proveedor
- Dado un slot ya reservado Cuando se consulta disponibilidad Entonces aparece bloqueado

**Notas tecnicas**
- Validacion server-side; misma logica consumida por web y movil

**Subtareas**
- [ ] Validacion de solapamiento
- [ ] Manejo de tz
- [ ] Marcado de slots reservados
- [ ] Pruebas de borde (cambio de dia, DST)

**Fuera de alcance:** Calendarios externos (Google/Outlook)

### WEB-03 — [WEB] Crear el dashboard del cliente (/app)

> Como cliente, quiero crear el dashboard del cliente (/app), para reservar y gestionar contrataciones sin estados inconsistentes.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Cliente
- **Sprint sugerido:** S3 (2026-10-05 -> 2026-10-16) · **Release:** F2 · **Backlog Order:** 23 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-11
- **Depende de:** BE-03

**Contexto.** La ruta /app existe como constante pero no en el router; el cliente no tiene una vista de proxima accion.

**Criterios de aceptacion**
- Dado un cliente autenticado Cuando entra a /app Entonces ve sus reservas activas
- Dado varias reservas Cuando se ordenan Entonces se prioriza la accion pendiente (pago > confirmacion > soporte)
- Dado sin reservas o error Cuando se carga Entonces hay estado vacio y estado de error accesibles

**Notas tecnicas**
- Consume estados unificados de contratacion/pago/soporte

**Subtareas**
- [ ] Crear ruta y pagina
- [ ] Widget de proxima accion
- [ ] Estados vacio/error
- [ ] Navegacion accesible

**Fuera de alcance:** Metricas del proveedor

### WEB-04 — [WEB] Gestionar solicitudes con comandos backend

> Como proveedor, quiero gestionar solicitudes con comandos backend, para reservar y gestionar contrataciones sin estados inconsistentes.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Proveedor
- **Sprint sugerido:** S3 (2026-10-05 -> 2026-10-16) · **Release:** F2 · **Backlog Order:** 24 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-13
- **Depende de:** BE-04

**Contexto.** La UI del proveedor ejecuta transiciones en el cliente; debe depender de permisos remotos y refrescar ante conflicto.

**Criterios de aceptacion**
- Dado la lista de solicitudes Cuando se renderiza Entonces los botones dependen de permisos devueltos por el backend
- Dado un conflicto 409 Cuando ocurre Entonces la UI refresca el estado real
- Dado una accion con impacto en dinero Cuando se ejecuta Entonces no se actualiza optimistamente

**Notas tecnicas**
- Invoca booking-command; sin optimistic update en dinero

**Subtareas**
- [ ] Conectar acciones a la funcion
- [ ] Manejo de conflicto con refetch
- [ ] Deshabilitar botones por permiso remoto

**Fuera de alcance:** Pantalla de pagos del proveedor (WEB-06)

### MOB-06 — [MOBILE] Gestionar solicitudes como proveedor en movil

> Como proveedor, quiero gestionar solicitudes como proveedor en movil, para reservar y gestionar contrataciones sin estados inconsistentes.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Proveedor
- **Sprint sugerido:** S5 (2026-11-02 -> 2026-11-13) · **Release:** F3 · **Backlog Order:** 29 · **Frente:** Movil (1,0) · **RQ:** RQ-13
- **Depende de:** MOB-02|BE-04

**Contexto.** El proveedor quiere aceptar e iniciar servicios desde el telefono viendo solo acciones validas.

**Criterios de aceptacion**
- Dado una solicitud Cuando se muestra Entonces solo aparecen las acciones permitidas por el backend
- Dado un conflicto Cuando ocurre Entonces la pantalla refresca
- Dado un push de nueva solicitud Cuando se abre Entonces navega a la solicitud correcta

**Notas tecnicas**
- Comparte maquina de estados con web; deep links de MOB-10

**Subtareas**
- [ ] Lista y detalle de solicitudes
- [ ] Acciones por permiso remoto
- [ ] Integrar deep link de push
- [ ] Manejo de conflicto

**Fuera de alcance:** Confirmacion (MOB-08)

---

## EP-05 · Pagos y liquidacion

**Resultado:** PSP elegido, onboarding del proveedor, checkout CLP, ledger idempotente, webhooks firmados, comision, conciliacion y reembolso.  
**Release/gate:** Gate 3 · **Sprints:** S1-S7 · **19 historias / 115 puntos**

### PO-02 — [PRODUCT] Spike: validar proveedor de pagos para Chile

> Como sistema, quiero spike: validar proveedor de pagos para Chile, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Spike · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S1 (2026-09-07 -> 2026-09-18) · **Release:** F0 · **Backlog Order:** 32 · **Frente:** Producto/UX (0,5) · **RQ:** RQ-16
- **Depende de:** PO-01

**Contexto.** No se puede disenar checkout sobre capacidades inexistentes; hay que comprobar el flujo marketplace en Chile antes de comprometer arquitectura.

**Criterios de aceptacion**
- Dado Mercado Pago y Stripe Connect Cuando se prueban en sandbox Entonces se verifica CLP, onboarding de proveedores, split/payout, comision, reembolso y webhooks firmados
- Dado los tiempos de autorizacion/captura Cuando se comparan con la anticipacion de reservas Entonces se documenta cuando cobrar, capturar y transferir
- Dado legal Cuando revisa Entonces valida el lenguaje de retencion/autorizacion
- Dado la evaluacion Cuando termina Entonces se elige un PSP o se declara no-go por escrito

**Notas tecnicas**
- Resultado: ADR-001-proveedor-pagos-chile.md; define merchant of record, costos y limitaciones
- Bloquea DB-05, BE-05, BE-06 y BE-07

**Subtareas**
- [ ] Prototipo sandbox Mercado Pago
- [ ] Prototipo sandbox Stripe Connect
- [ ] Matriz de criterios Chile/CLP/split/refund/tiempos
- [ ] Revision legal del lenguaje de retencion
- [ ] ADR con la decision

**Fuera de alcance:** Integracion productiva; Segundo PSP

### PO-03 — [PRODUCT] Definir la politica de cobro y liberacion

> Como admin, quiero definir la politica de cobro y liberacion, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Admin
- **Sprint sugerido:** S1 (2026-09-07 -> 2026-09-18) · **Release:** F0 · **Backlog Order:** 33 · **Frente:** Producto/UX (0,5) · **RQ:** RQ-16
- **Depende de:** PO-02

**Contexto.** Operaciones necesita reglas explicitas de cuando cobrar, confirmar, liberar, cancelar y reembolsar, compatibles con el PSP elegido.

**Criterios de aceptacion**
- Dado el PSP elegido Cuando se define la politica Entonces fija el momento de cobro/captura
- Dado el cierre del servicio Cuando se define Entonces establece la ventana de confirmacion
- Dado cancelaciones y casos excepcionales Cuando se documentan Entonces cubren reembolso total y parcial

**Notas tecnicas**
- Insumo para BE-06, BE-09, BE-11 y EP-07

**Subtareas**
- [ ] Documento de politica de cobro
- [ ] Ventana de confirmacion
- [ ] Reglas de cancelacion por tramo
- [ ] Revision legal

**Fuera de alcance:** Promociones / cupones

### DB-05 — [DB] Crear el ledger de pagos en CLP

> Como sistema, quiero crear el ledger de pagos en CLP, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S4 (2026-10-19 -> 2026-10-30) · **Release:** F3 · **Backlog Order:** 38 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-17
- **Depende de:** DB-04|PO-02

**Contexto.** Se necesita registrar cada monto y estado financiero de una reserva con precision reconciliable.

**Criterios de aceptacion**
- Dado un pago Cuando se registra Entonces gross_amount, platform_fee, processor_fee y provider_net son enteros CLP y reconciliables (neto = bruto - comision - fee)
- Dado un booking Cuando se paga Entonces existe restriccion de unicidad por booking e idempotency_key
- Dado un estado Cuando cambia Entonces sigue la maquina not_started->pending->authorized_or_held->paid->release_pending->released con salidas failed/refunded/disputed

**Notas tecnicas**
- Tabla payments; sin tipo money ni flotantes
- Cada parte ve un DTO limitado (RLS de EP-01)

**Subtareas**
- [ ] Migracion de payments con checks de montos
- [ ] Unicidad booking/idempotency
- [ ] Enum de estados
- [ ] DTO por actor

**Fuera de alcance:** Datos PSP sensibles en columnas expuestas

### DB-06 — [DB] Persistir eventos de pago idempotentes

> Como sistema, quiero persistir eventos de pago idempotentes, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S4 (2026-10-19 -> 2026-10-30) · **Release:** F3 · **Backlog Order:** 39 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-19
- **Depende de:** DB-05

**Contexto.** Cada evento externo del PSP debe procesarse una sola vez aunque llegue repetido o fuera de orden.

**Criterios de aceptacion**
- Dado un evento de webhook Cuando se guarda Entonces external_event_id es unico
- Dado el payload Cuando se persiste Entonces no se exponen datos sensibles (se guarda payload_hash)
- Dado el procesamiento Cuando termina Entonces se registran received_at, processed_at y result

**Notas tecnicas**
- Tabla payment_events; ledger append-only
- Indice unique en external_event_id

**Subtareas**
- [ ] Migracion de payment_events
- [ ] Constraint de unicidad
- [ ] Columnas de resultado y timestamps

**Fuera de alcance:** Logica de convergencia (BE-07c)

### BE-05 — [BE] Iniciar el onboarding financiero del proveedor

> Como proveedor, quiero iniciar el onboarding financiero del proveedor, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Proveedor
- **Sprint sugerido:** S4 (2026-10-19 -> 2026-10-30) · **Release:** F3 · **Backlog Order:** 42 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-18
- **Depende de:** PO-02|BE-01|DB-05

**Contexto.** El proveedor necesita habilitar cobros mediante un flujo alojado/seguro del PSP sin que tokens secretos lleguen al cliente.

**Criterios de aceptacion**
- Dado un proveedor autenticado Cuando inicia onboarding Entonces ocurre en el flujo alojado/OAuth del PSP
- Dado el callback Cuando retorna Entonces el estado (onboarding_status, charges_enabled, payouts_enabled) se sincroniza y es reanudable
- Dado los tokens del PSP Cuando se guardan Entonces no quedan en columnas expuestas ni llegan al cliente

**Notas tecnicas**
- Tabla provider_payment_accounts; migracion 20260816000400_payment_accounts.sql
- Funcion payment-onboarding + callback seguro

**Subtareas**
- [ ] Migracion de provider_payment_accounts
- [ ] Funcion de inicio de onboarding
- [ ] Callback y sincronizacion de estado
- [ ] Manejo de reanudacion

**Fuera de alcance:** UI (WEB-06 / MOB-11)

### BE-06 — [BE] Crear el checkout en CLP

> Como cliente, quiero crear el checkout en CLP, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S4 (2026-10-19 -> 2026-10-30) · **Release:** F3 · **Backlog Order:** 43 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-14
- **Depende de:** BE-03|BE-05

**Contexto.** El cliente debe pagar el precio correcto de su reserva con un monto calculado en el servidor y una orden idempotente.

**Criterios de aceptacion**
- Dado un checkout Cuando se crea Entonces el monto se calcula desde la DB y nunca se acepta desde el cliente
- Dado una idempotency key Cuando se reusa Entonces no se crea una segunda orden/pago
- Dado un booking no elegible Cuando intenta pagar Entonces la funcion lo rechaza

**Notas tecnicas**
- Funcion payment-checkout; usa el flujo alojado/SDK del PSP
- Registra payments y devuelve sesion/orden

**Subtareas**
- [ ] Prueba de unicidad por booking/idempotency
- [ ] Calculo server-side de bruto/comision/fee/neto
- [ ] Creacion de orden en el PSP
- [ ] Manejo de estados iniciales

**Fuera de alcance:** Captura/liberacion final (BE-11c)

### MOB-05 — [MOBILE] Pagar desde el movil

> Como cliente, quiero pagar desde el movil, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S4 (2026-10-19 -> 2026-10-30) · **Release:** F3 · **Backlog Order:** 44 · **Frente:** Movil (1,0) · **RQ:** RQ-14
- **Depende de:** MOB-04|BE-06

**Contexto.** El cliente debe completar un checkout seguro sin que la app conozca secretos del PSP.

**Criterios de aceptacion**
- Dado el checkout movil Cuando se inicia Entonces usa el flujo SDK/alojado aprobado en el spike
- Dado el retorno por deep link Cuando ocurre Entonces se valida contra el backend antes de mostrar exito
- Dado un reintento Cuando el usuario lo hace Entonces no se duplica el pago

**Notas tecnicas**
- No persistir payloads de pago ni datos de tarjeta
- Deep link validado server-side

**Subtareas**
- [ ] Integrar SDK/checkout del PSP
- [ ] Validacion de retorno
- [ ] Manejo de reintento
- [ ] Estados de pago en el timeline

**Fuera de alcance:** Onboarding proveedor (MOB-11)

### WEB-05 — [WEB] Implementar el checkout web

> Como cliente, quiero implementar el checkout web, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S4 (2026-10-19 -> 2026-10-30) · **Release:** F3 · **Backlog Order:** 45 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-14
- **Depende de:** BE-06

**Contexto.** El cliente debe revisar y pagar su contratacion con claridad y sin duplicar cargos ante errores.

**Criterios de aceptacion**
- Dado la pantalla de checkout Cuando se muestra Entonces resume servicio, monto bruto y politicas aplicables (version legal de EP-08)
- Dado un error de pago Cuando ocurre Entonces permite reintentar sin generar un segundo cargo
- Dado el resultado Cuando llega Entonces se confirma desde el backend, no desde el retorno del cliente

**Notas tecnicas**
- Usa SDK/checkout alojado del PSP elegido
- Pagina checkout-page.tsx

**Subtareas**
- [ ] UI de resumen y politicas
- [ ] Integracion del flujo del PSP
- [ ] Manejo de reintento idempotente
- [ ] Confirmacion via backend/estado

**Fuera de alcance:** Pagos del proveedor (WEB-06)

### BE-07a — [BE] Webhook de pago: validar la firma

> Como sistema, quiero webhook de pago: validar la firma, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S4 (2026-10-19 -> 2026-10-30) · **Release:** F3 · **Backlog Order:** 46 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-19
- **Depende de:** BE-06|DB-06

**Contexto.** El webhook publico solo debe aceptar eventos con firma valida del PSP calculada sobre el body original.

**Criterios de aceptacion**
- Dado un webhook entrante Cuando se recibe Entonces la firma se valida sobre el cuerpo crudo sin re-serializar
- Dado una firma invalida o ausente Cuando llega Entonces se responde 4xx y no se procesa
- Dado un reloj desfasado Cuando el timestamp del evento excede la tolerancia Entonces se rechaza

**Notas tecnicas**
- Funcion payment-webhook; leer raw body antes de parsear
- Secretos del PSP solo server-side

**Subtareas**
- [ ] Lectura de raw body
- [ ] Verificacion de firma HMAC
- [ ] Tolerancia de timestamp
- [ ] Pruebas con firmas validas/invalidas

**Fuera de alcance:** Deduplicacion (BE-07b)

### BE-07b — [BE] Webhook de pago: deduplicar y ordenar

> Como sistema, quiero webhook de pago: deduplicar y ordenar, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S4 (2026-10-19 -> 2026-10-30) · **Release:** F3 · **Backlog Order:** 47 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-19
- **Depende de:** BE-07a

**Contexto.** Los eventos repetidos o fuera de orden no deben duplicar efectos ni retroceder el estado del pago.

**Criterios de aceptacion**
- Dado un external_event_id ya visto Cuando llega de nuevo Entonces se responde 200 sin repetir efectos
- Dado un evento mas antiguo que el estado actual Cuando llega Entonces no degrada el estado
- Dado un evento nuevo Cuando se procesa Entonces se marca processed_at y result en payment_events

**Notas tecnicas**
- Insert-or-ignore sobre payment_events; comparacion de secuencia/tipo

**Subtareas**
- [ ] Insert idempotente en payment_events
- [ ] Guarda de orden por tipo/secuencia
- [ ] Pruebas de duplicado y de desorden

**Fuera de alcance:** Convergencia de estado compleja (BE-07c)

### BE-07c — [BE] Webhook de pago: converger el estado

> Como sistema, quiero webhook de pago: converger el estado, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Story · **Puntos:** 3 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S4 (2026-10-19 -> 2026-10-30) · **Release:** F3 · **Backlog Order:** 48 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-19
- **Depende de:** BE-07b

**Contexto.** Tras deduplicar, el estado del pago debe converger al valor correcto ante secuencias incompletas o reintentos.

**Criterios de aceptacion**
- Dado una serie de eventos aplicados en cualquier orden valido Cuando terminan Entonces payments.status refleja el estado final correcto
- Dado un evento faltante Cuando luego llega Entonces el estado se corrige sin intervencion manual
- Dado un cambio de estado Cuando ocurre Entonces se escribe un audit_event

**Notas tecnicas**
- Funcion de reduccion determinista sobre el historial de eventos

**Subtareas**
- [ ] Reductor de estado por historial
- [ ] Escritura de auditoria
- [ ] Pruebas de convergencia

**Fuera de alcance:** Conciliacion (BE-08)

### BE-09 — [BE] Ejecutar reembolsos seguros

> Como admin, quiero ejecutar reembolsos seguros, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Admin
- **Sprint sugerido:** S6 (2026-11-16 -> 2026-11-27) · **Release:** F4 · **Backlog Order:** 49 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-20
- **Depende de:** BE-07c|DB-08

**Contexto.** Soporte debe poder devolver montos autorizados sin duplicar operaciones y dejando rastro.

**Criterios de aceptacion**
- Dado un reembolso Cuando se solicita Entonces exige rol autorizado y motivo obligatorio
- Dado el mismo reembolso Cuando se reintenta Entonces es idempotente y no duplica la devolucion
- Dado un fallo del PSP Cuando ocurre Entonces el reembolso queda pendiente y alertado

**Notas tecnicas**
- Funcion payment-refund; total y parcial si el PSP lo admite
- Escribe audit_event

**Subtareas**
- [ ] Funcion de reembolso idempotente
- [ ] Validacion de rol y motivo
- [ ] Manejo de fallo y cola pendiente
- [ ] Pruebas: total, parcial, duplicado, fallido

**Fuera de alcance:** Resolucion de disputa completa (BE-13)

### BE-15 — [BE] Cancelacion con reembolso por cliente o proveedor

> Como cliente, quiero cancelacion con reembolso por cliente o proveedor, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Cliente
- **Sprint sugerido:** S7 (2026-11-30 -> 2026-12-11) · **Release:** F4 · **Backlog Order:** 56 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-20
- **Depende de:** BE-09

**Contexto.** Falta el flujo de cancelacion que, segun la ventana de PO-03, dispara un reembolso total o parcial.

**Criterios de aceptacion**
- Dado una cancelacion dentro de la ventana permitida Cuando la hace el cliente Entonces se calcula el reembolso segun la politica y se inicia via BE-09
- Dado una cancelacion del proveedor Cuando ocurre Entonces el cliente recibe reembolso total
- Dado un booking ya en confirmacion o con hold Cuando se intenta cancelar Entonces se rechaza o deriva a soporte

**Notas tecnicas**
- Consume la politica de PO-03; reutiliza BE-09

**Subtareas**
- [ ] Endpoint de cancelacion
- [ ] Calculo de reembolso por tramo
- [ ] Transicion de estados
- [ ] Pruebas por rol y por tramo

**Fuera de alcance:** Penalizaciones / scoring de cancelacion

### BE-08 — [BE] Conciliar pagos con el PSP

> Como admin, quiero conciliar pagos con el PSP, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Admin
- **Sprint sugerido:** S5 (2026-11-02 -> 2026-11-13) · **Release:** F3 · **Backlog Order:** 64 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-30
- **Depende de:** BE-07c

**Contexto.** Operaciones debe detectar divergencias entre el PSP y la base local antes de que afecten saldos.

**Criterios de aceptacion**
- Dado un periodo Cuando se ejecuta la conciliacion Entonces produce un reporte consultable de coincidencias y divergencias
- Dado una divergencia Cuando se detecta Entonces genera una alerta
- Dado una diferencia de dinero Cuando aparece Entonces no se corrige automaticamente sin una regla explicita

**Notas tecnicas**
- Funcion payment-reconcile; alertas via outbox (EP-09)

**Subtareas**
- [ ] Job/consulta de conciliacion
- [ ] Deteccion y alerta de divergencia
- [ ] Reporte para admin
- [ ] Pruebas con datos divergentes

**Fuera de alcance:** Ajuste automatico de saldos

### QA-03a — [QA] Caos de pagos: webhooks duplicados

> Como sistema, quiero caos de pagos: webhooks duplicados, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S5 (2026-11-02 -> 2026-11-13) · **Release:** F3 · **Backlog Order:** 65 · **Frente:** QA/Seguridad (0,5) · **RQ:** RQ-19
- **Depende de:** BE-07c

**Contexto.** Hay que demostrar que los webhooks duplicados son inocuos de punta a punta.

**Criterios de aceptacion**
- Dado un webhook Cuando se reenvia N veces Entonces no se repiten cargos, transferencias ni reembolsos
- Dado el ledger Cuando se inspecciona tras los duplicados Entonces cada external_event_id aparece una sola vez

**Notas tecnicas**
- Suite de sandbox integrada al CI; usa payment_events

**Subtareas**
- [ ] Escenario de reenvio masivo
- [ ] Asserts sobre efectos unicos
- [ ] Integracion al CI

**Fuera de alcance:** Desorden (QA-03b)

### QA-03b — [QA] Caos de pagos: eventos fuera de orden

> Como sistema, quiero caos de pagos: eventos fuera de orden, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S5 (2026-11-02 -> 2026-11-13) · **Release:** F3 · **Backlog Order:** 66 · **Frente:** QA/Seguridad (0,5) · **RQ:** RQ-19
- **Depende de:** BE-07c

**Contexto.** Los eventos que llegan desordenados deben converger al estado correcto.

**Criterios de aceptacion**
- Dado eventos aplicados en orden inverso o intercalado Cuando terminan Entonces payments.status es el correcto
- Dado un evento tardio Cuando llega despues del final Entonces no degrada el estado

**Notas tecnicas**
- Complementa BE-07b/BE-07c

**Subtareas**
- [ ] Generador de secuencias desordenadas
- [ ] Asserts de convergencia
- [ ] Integracion al CI

**Fuera de alcance:** Timeout (QA-03c)

### WEB-06 — [WEB] Mostrar onboarding y pagos del proveedor

> Como proveedor, quiero mostrar onboarding y pagos del proveedor, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Proveedor
- **Sprint sugerido:** S5 (2026-11-02 -> 2026-11-13) · **Release:** F3 · **Backlog Order:** 67 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-26
- **Depende de:** BE-05|BE-08

**Contexto.** El proveedor necesita saber si puede cobrar y cuanto recibira, sin exponer datos sensibles del PSP.

**Criterios de aceptacion**
- Dado el estado de onboarding Cuando se muestra Entonces es accionable (continuar, corregir, completado)
- Dado sus pagos Cuando se listan Entonces se ve bruto, comision, fee y neto en CLP
- Dado datos del PSP Cuando se renderiza Entonces no se exponen tokens ni identificadores sensibles

**Notas tecnicas**
- Consume DTO limitado de payments; ruta /provider/pagos

**Subtareas**
- [ ] Vista de estado de onboarding
- [ ] Listado de pagos con desglose
- [ ] Estados vacio/error

**Fuera de alcance:** Conciliacion (es admin)

### QA-03c — [QA] Caos de pagos: timeout y reintento

> Como sistema, quiero caos de pagos: timeout y reintento, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Task · **Puntos:** 3 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S5 (2026-11-02 -> 2026-11-13) · **Release:** F3 · **Backlog Order:** 68 · **Frente:** QA/Seguridad (0,5) · **RQ:** RQ-19
- **Depende de:** BE-08

**Contexto.** Un timeout del PSP seguido de reintento no debe duplicar dinero.

**Criterios de aceptacion**
- Dado un timeout en la creacion de orden Cuando el cliente reintenta Entonces existe una sola orden
- Dado un reintento de captura Cuando ocurre Entonces la operacion es idempotente

**Notas tecnicas**
- Usa idempotency keys de BE-06

**Subtareas**
- [ ] Simular timeouts
- [ ] Reintentos controlados
- [ ] Asserts de no-duplicidad

**Fuera de alcance:** Pentest (QA-06)

### MOB-11 — [MOBILE] Consultar onboarding y netos en movil

> Como proveedor, quiero consultar onboarding y netos en movil, para cobrar y pagar en CLP de forma intermediada y trazable.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Proveedor
- **Sprint sugerido:** S5 (2026-11-02 -> 2026-11-13) · **Release:** F4 · **Backlog Order:** 73 · **Frente:** Movil (1,0) · **RQ:** RQ-26
- **Depende de:** BE-05|BE-08|MOB-06

**Contexto.** El proveedor movil quiere conocer su habilitacion para cobrar y sus pagos, en paridad con la web.

**Criterios de aceptacion**
- Dado el estado de onboarding Cuando se muestra en movil Entonces coincide con el de la web
- Dado los montos Cuando se listan Entonces estan en CLP con desglose
- Dado una accion sensible (continuar onboarding) Cuando se toca Entonces abre el flujo seguro del PSP

**Notas tecnicas**
- Reusa el DTO limitado de payments

**Subtareas**
- [ ] Vista de onboarding movil
- [ ] Listado de netos
- [ ] Apertura de flujo seguro

**Fuera de alcance:** Conciliacion / admin

---

## EP-06 · Confirmacion de termino

**Resultado:** Cierre bilateral por codigo OTP o aprobacion directa del cliente, con liberacion de fondos idempotente y auditada.  
**Release/gate:** Gate 4 · **Sprints:** S5-S8 · **11 historias / 54 puntos**

### DB-07 — [DB] Modelar la confirmacion de termino

> Como cliente, quiero modelar la confirmacion de termino, para liberar el pago solo tras confirmar que el servicio se hizo bien.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S5 (2026-11-02 -> 2026-11-13) · **Release:** F4 · **Backlog Order:** 41 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-21
- **Depende de:** DB-05

**Contexto.** El pago solo debe avanzar tras confirmar el servicio; se necesita una tabla que guarde solo el hash del codigo, intentos y expiracion.

**Criterios de aceptacion**
- Dado un booking Cuando se solicita confirmacion Entonces existe como maximo una confirmacion activa (constraint unico)
- Dado el codigo Cuando se guarda Entonces se persiste solo su hash con sal/pepper, nunca en texto plano
- Dado la confirmacion Cuando se inspecciona Entonces registra failed_attempts, expires_at, requested_by, confirmed_by y confirmed_at

**Notas tecnicas**
- Tabla service_confirmations; migracion 20260816000600
- Maquina not_requested->pending->confirmed; salidas expired/blocked_by_case/admin_resolved

**Subtareas**
- [ ] Migracion con constraint de unicidad
- [ ] Columnas de intentos/expiracion/actores
- [ ] Prueba de una sola confirmacion activa

**Fuera de alcance:** Generacion del codigo (BE-10)

### BE-10 — [BE] Solicitar la confirmacion de termino

> Como proveedor, quiero solicitar la confirmacion de termino, para liberar el pago solo tras confirmar que el servicio se hizo bien.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Proveedor
- **Sprint sugerido:** S6 (2026-11-16 -> 2026-11-27) · **Release:** F4 · **Backlog Order:** 50 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-21
- **Depende de:** DB-07|BE-04

**Contexto.** El proveedor pide confirmacion al terminar; el backend genera un codigo CSPRNG y notifica al cliente, que es el unico que puede verlo.

**Criterios de aceptacion**
- Dado un booking Cuando el proveedor solicita termino Entonces solo se acepta si esta in_progress
- Dado la solicitud Cuando se procesa Entonces se genera un codigo de 6 digitos con CSPRNG y se guarda su hash
- Dado la confirmacion pendiente Cuando se crea Entonces el cliente recibe una notificacion y solo el cliente puede ver el codigo

**Notas tecnicas**
- Funcion request-completion; _shared/otp.ts
- Validez sugerida 30 min configurable; 5 intentos

**Subtareas**
- [ ] Generador CSPRNG + hash
- [ ] Validacion de estado del booking
- [ ] Emision de notificacion
- [ ] Exposicion del codigo solo al cliente

**Fuera de alcance:** Validacion del codigo (BE-11a)

### BE-11a — [BE] Validar el codigo de termino (OTP)

> Como cliente, quiero validar el codigo de termino (OTP), para liberar el pago solo tras confirmar que el servicio se hizo bien.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S6 (2026-11-16 -> 2026-11-27) · **Release:** F4 · **Backlog Order:** 55 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-21
- **Depende de:** BE-10

**Contexto.** La validacion del OTP debe respetar expiracion, limite de intentos y un solo uso, sin filtrar informacion en los errores.

**Criterios de aceptacion**
- Dado un codigo expirado o con 5 intentos fallidos Cuando se envia Entonces se rechaza y se exige regeneracion o soporte
- Dado un codigo valido Cuando se usa una vez Entonces queda consumido y no puede reutilizarse
- Dado un codigo incorrecto Cuando se envia Entonces el error es generico y no revela el codigo ni cuantos intentos quedan al atacante

**Notas tecnicas**
- Funcion confirm-completion; comparacion de estado esperado para evitar doble confirmacion
- Nunca validar en el cliente

**Subtareas**
- [ ] Verificacion de hash con timing safe
- [ ] Control de expiracion e intentos
- [ ] Marca de un solo uso
- [ ] Pruebas de fuerza bruta y reuso

**Fuera de alcance:** Bloqueo por hold (BE-11b)

### MOB-08 — [MOBILE] Ingresar el codigo en movil (proveedor)

> Como proveedor, quiero ingresar el codigo en movil (proveedor), para liberar el pago solo tras confirmar que el servicio se hizo bien.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Proveedor
- **Sprint sugerido:** S6 (2026-11-16 -> 2026-11-27) · **Release:** F4 · **Backlog Order:** 57 · **Frente:** Movil (1,0) · **RQ:** RQ-21
- **Depende de:** MOB-06|BE-11a

**Contexto.** El proveedor confirma el cierre desde la visita, con pegado/autofill y respetando el limite de intentos.

**Criterios de aceptacion**
- Dado el campo Cuando el proveedor ingresa el codigo Entonces admite pegado y autofill de 6 digitos
- Dado varios intentos fallidos Cuando se superan Entonces se bloquea y deriva a soporte
- Dado sin conexion Cuando intenta confirmar Entonces no se confirma offline

**Notas tecnicas**
- Error generico; confirmacion visual solo tras backend

**Subtareas**
- [ ] Campo con autofill/paste
- [ ] Control de intentos
- [ ] Guarda offline
- [ ] Feedback post-backend

**Fuera de alcance:** -

### WEB-07 — [WEB] Mostrar el codigo o confirmar directamente (cliente)

> Como cliente, quiero mostrar el codigo o confirmar directamente (cliente), para liberar el pago solo tras confirmar que el servicio se hizo bien.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S7 (2026-11-30 -> 2026-12-11) · **Release:** F4 · **Backlog Order:** 59 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-21
- **Depende de:** BE-10|BE-11a

**Contexto.** El cliente aprueba el termino solo tras revisar; ve el codigo temporal o confirma directamente, con la opcion de reportar un problema.

**Criterios de aceptacion**
- Dado una confirmacion pendiente Cuando el cliente entra Entonces ve el codigo solo el cliente, con contador de expiracion
- Dado que todo esta correcto Cuando el cliente confirma directamente Entonces se llama a confirm-completion
- Dado un problema Cuando el cliente elige reportar Entonces se abre un caso y se aplica hold

**Notas tecnicas**
- Componente client-confirmation.tsx; codigo ocultable y accesible

**Subtareas**
- [ ] UI de codigo con expiracion
- [ ] Accion de confirmacion directa
- [ ] Accion reportar problema
- [ ] Estados de error

**Fuera de alcance:** Ingreso de codigo del proveedor (WEB-08)

### WEB-08 — [WEB] Ingresar el codigo de termino (proveedor)

> Como proveedor, quiero ingresar el codigo de termino (proveedor), para liberar el pago solo tras confirmar que el servicio se hizo bien.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Proveedor
- **Sprint sugerido:** S7 (2026-11-30 -> 2026-12-11) · **Release:** F4 · **Backlog Order:** 60 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-21
- **Depende de:** BE-11a

**Contexto.** El proveedor valida el codigo entregado por el cliente; los errores no deben revelar informacion y el exito se muestra solo tras respuesta del backend.

**Criterios de aceptacion**
- Dado el formulario Cuando el proveedor escribe Entonces acepta 6 digitos con autofill/paste
- Dado un codigo incorrecto Cuando se envia Entonces el error es generico
- Dado un codigo correcto Cuando el backend responde Entonces recien ahi se muestra la confirmacion visual

**Notas tecnicas**
- Componente provider-code-form.tsx
- Bloqueo y derivacion a soporte al superar intentos

**Subtareas**
- [ ] Campo numerico de 6 digitos
- [ ] Manejo de error generico
- [ ] Confirmacion visual post-backend
- [ ] Bloqueo por intentos

**Fuera de alcance:** Confirmacion movil (MOB-08)

### BE-11b — [BE] Bloquear la liberacion si hay hold

> Como sistema, quiero bloquear la liberacion si hay hold, para liberar el pago solo tras confirmar que el servicio se hizo bien.

- **Tipo:** Story · **Puntos:** 3 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S7 (2026-11-30 -> 2026-12-11) · **Release:** F4 · **Backlog Order:** 63 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-22
- **Depende de:** BE-11a|DB-08

**Contexto.** Una incidencia con payout_hold = true debe impedir que la confirmacion dispare la liberacion de fondos.

**Criterios de aceptacion**
- Dado un caso abierto con payout_hold Cuando se confirma el termino Entonces la liberacion no se ejecuta y el estado queda blocked_by_case
- Dado que el hold se levanta Cuando se resuelve el caso Entonces la liberacion puede reanudarse
- Dado un intento de liberar con hold activo Cuando ocurre Entonces se registra en auditoria

**Notas tecnicas**
- Lee support_cases.payout_hold; transaccion corta

**Subtareas**
- [ ] Guarda de hold en la liberacion
- [ ] Estado blocked_by_case
- [ ] Reanudacion tras resolucion
- [ ] Pruebas de bloqueo/reanudacion

**Fuera de alcance:** Resolucion del caso (BE-13)

### MOB-07 — [MOBILE] Confirmar termino en movil (cliente)

> Como cliente, quiero confirmar termino en movil (cliente), para liberar el pago solo tras confirmar que el servicio se hizo bien.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S7 (2026-11-30 -> 2026-12-11) · **Release:** F4 · **Backlog Order:** 69 · **Frente:** Movil (1,0) · **RQ:** RQ-21
- **Depende de:** MOB-05|BE-11a

**Contexto.** El cliente muestra el codigo o reporta un problema de forma segura desde el telefono.

**Criterios de aceptacion**
- Dado el codigo Cuando se muestra Entonces no se persiste en el dispositivo y la expiracion es visible
- Dado que el cliente reporta un problema Cuando lo hace Entonces se abre un caso y se aplica hold
- Dado sin conexion Cuando intenta confirmar Entonces la accion no se completa offline

**Notas tecnicas**
- No guardar OTP; push de EP-09 abre esta pantalla

**Subtareas**
- [ ] Pantalla de codigo/confirmacion
- [ ] Accion reportar problema
- [ ] Guardas offline
- [ ] Accesibilidad (alternativa a copiar OTP)

**Fuera de alcance:** Ingreso de codigo (MOB-08)

### BE-11c — [BE] Liberar fondos de forma idempotente

> Como sistema, quiero liberar fondos de forma idempotente, para liberar el pago solo tras confirmar que el servicio se hizo bien.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S7 (2026-11-30 -> 2026-12-11) · **Release:** F4 · **Backlog Order:** 72 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-21
- **Depende de:** BE-11b

**Contexto.** Tras una confirmacion valida y sin hold, la liberacion/transferencia al proveedor debe ser idempotente y auditada.

**Criterios de aceptacion**
- Dado una confirmacion valida sin hold Cuando se libera Entonces se llama al PSP con idempotency key y el estado pasa a release_pending y luego released
- Dado un reintento de liberacion Cuando ocurre Entonces no se transfiere dos veces
- Dado la liberacion Cuando se completa Entonces se escribe un audit_event con actor, metodo y timestamp

**Notas tecnicas**
- Funcion de liberacion; confirma con webhook final (BE-07)

**Subtareas**
- [ ] Llamada idempotente de payout/captura
- [ ] Transicion de estados de pago
- [ ] Escritura de auditoria
- [ ] Pruebas de reintento

**Fuera de alcance:** Conciliacion (BE-08)

### BE-16 — [BE] Validar la resena server-side

> Como cliente, quiero validar la resena server-side, para liberar el pago solo tras confirmar que el servicio se hizo bien.

- **Tipo:** Story · **Puntos:** 3 · **Prioridad:** Normal · **Riesgo:** Medio · **Actor:** Cliente
- **Sprint sugerido:** S7 (2026-11-30 -> 2026-12-11) · **Release:** F4 · **Backlog Order:** 74 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-24
- **Depende de:** BE-11c

**Contexto.** La resena hoy se habilita en el cliente si el booking esta completed; debe exigirse confirmacion validada en el servidor y unicidad.

**Criterios de aceptacion**
- Dado una resena Cuando se crea Entonces el backend verifica que la contratacion esta confirmed (no solo completed en cliente)
- Dado un segundo intento de resena para la misma contratacion Cuando ocurre Entonces se rechaza por unicidad
- Dado una resena valida Cuando se guarda Entonces actualiza el rating agregado del proveedor

**Notas tecnicas**
- Trigger o funcion; constraint unique(booking_id, author_id)

**Subtareas**
- [ ] Validacion server-side de estado
- [ ] Constraint de unicidad
- [ ] Recalculo de rating
- [ ] Pruebas negativas

**Fuera de alcance:** Moderacion de resenas

### WEB-16 — [WEB] Resenar una contratacion confirmada

> Como cliente, quiero resenar una contratacion confirmada, para liberar el pago solo tras confirmar que el servicio se hizo bien.

- **Tipo:** Story · **Puntos:** 2 · **Prioridad:** Low · **Riesgo:** Bajo · **Actor:** Cliente
- **Sprint sugerido:** S8 (2026-12-14 -> 2026-12-25) · **Release:** F4 · **Backlog Order:** 75 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-24
- **Depende de:** BE-16

**Contexto.** El cliente debe poder dejar una resena solo cuando la contratacion esta realmente confirmada.

**Criterios de aceptacion**
- Dado una contratacion confirmed Cuando el cliente abre resena Entonces el formulario esta disponible
- Dado una contratacion no confirmada Cuando se intenta Entonces la accion no aparece
- Dado una resena ya enviada Cuando se vuelve a entrar Entonces se muestra la resena existente sin permitir duplicar

**Notas tecnicas**
- Consume BE-16

**Subtareas**
- [ ] Formulario de resena
- [ ] Gating por estado
- [ ] Vista de resena existente

**Fuera de alcance:** Respuestas del proveedor a resenas

---

## EP-07 · Soporte y disputas

**Resultado:** Casos asociados a la contratacion con evidencias, mensajes asincronicos, hold financiero y resolucion administrativa trazable.  
**Release/gate:** Gate 4 · **Sprints:** S2-S7 · **8 historias / 58 puntos**

### PO-04 — [PRODUCT] Definir la matriz de soporte y SLA

> Como admin, quiero definir la matriz de soporte y SLA, para resolver problemas con la contratacion conservando el dinero retenido.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Admin
- **Sprint sugerido:** S2 (2026-09-21 -> 2026-10-02) · **Release:** F1 · **Backlog Order:** 34 · **Frente:** Producto/UX (0,5) · **RQ:** RQ-23
- **Depende de:** PO-03

**Contexto.** Soporte necesita categorias y tiempos de respuesta para operar el piloto y para saber que categoria aplica hold.

**Criterios de aceptacion**
- Dado las categorias Cuando se definen Entonces cubren ausencia, calidad, cobro, cancelacion y seguridad
- Dado cada categoria Cuando se documenta Entonces indica si aplica payout_hold
- Dado cada categoria Cuando se opera Entonces tiene SLA y set de resoluciones permitidas

**Notas tecnicas**
- Insumo para DB-08, BE-12 y BE-13

**Subtareas**
- [ ] Taxonomia de categorias
- [ ] Mapa categoria -> hold
- [ ] SLA por categoria
- [ ] Catalogo de resoluciones

**Fuera de alcance:** Chat en tiempo real; Centro de ayuda avanzado

### DB-08 — [DB] Modelar casos y hold financiero

> Como cliente, quiero modelar casos y hold financiero, para resolver problemas con la contratacion conservando el dinero retenido.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S5 (2026-11-02 -> 2026-11-13) · **Release:** F4 · **Backlog Order:** 40 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-23
- **Depende de:** DB-05|PO-04

**Contexto.** Se necesita una estructura de casos asociada a la contratacion, con mensajes, adjuntos, severidad y un flag que bloquee la liberacion.

**Criterios de aceptacion**
- Dado un caso Cuando se crea Entonces pertenece a un booking y a sus participantes
- Dado payout_hold = true Cuando existe Entonces la liberacion de fondos queda bloqueada (consumido por BE-11b)
- Dado la actividad del caso Cuando ocurre Entonces mensajes, adjuntos y resolucion quedan auditados

**Notas tecnicas**
- Tablas support_cases, support_messages, support_attachments; migracion 20260816000700
- Maquina open->awaiting_user|awaiting_provider|under_review->resolved->closed

**Subtareas**
- [ ] Migracion de tablas de soporte
- [ ] Flag payout_hold e indices
- [ ] Politicas RLS por participante/rol soporte
- [ ] Prueba de aislamiento de adjuntos

**Fuera de alcance:** UI (WEB-09/WEB-10/MOB-09)

### BE-12 — [BE] Abrir un caso asociado al servicio

> Como cliente, quiero abrir un caso asociado al servicio, para resolver problemas con la contratacion conservando el dinero retenido.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S6 (2026-11-16 -> 2026-11-27) · **Release:** F4 · **Backlog Order:** 51 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-23
- **Depende de:** DB-08|BE-01

**Contexto.** Cliente o proveedor deben poder reportar problemas con contexto de la contratacion; la apertura aplica hold segun la politica.

**Criterios de aceptacion**
- Dado un participante del booking Cuando abre un caso Entonces se crea con categoria, descripcion y adjuntos validados
- Dado la categoria Cuando aplica hold segun PO-04 Entonces payout_hold se activa de forma atomica con la creacion
- Dado un no participante Cuando intenta abrir un caso Entonces se rechaza

**Notas tecnicas**
- Funcion support-case-command; adjuntos con MIME/tamano permitidos

**Subtareas**
- [ ] Endpoint de apertura
- [ ] Aplicacion atomica de hold por categoria
- [ ] Validacion de adjuntos
- [ ] Notificacion a soporte

**Fuera de alcance:** Resolucion (BE-13)

### BE-13 — [BE] Resolver la incidencia con trazabilidad

> Como admin, quiero resolver la incidencia con trazabilidad, para resolver problemas con la contratacion conservando el dinero retenido.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Admin
- **Sprint sugerido:** S6 (2026-11-16 -> 2026-11-27) · **Release:** F4 · **Backlog Order:** 52 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-30
- **Depende de:** BE-09|BE-12

**Contexto.** Soporte debe resolver y ejecutar la accion financiera aprobada (reembolso, liberacion o sin accion) sin cerrar casos con pendientes.

**Criterios de aceptacion**
- Dado una resolucion Cuando se registra Entonces el motivo es obligatorio
- Dado una accion financiera Cuando se decide Entonces queda correlacionada con la resolucion y con su audit_event
- Dado un caso con accion financiera pendiente Cuando se intenta cerrar Entonces el cierre se impide

**Notas tecnicas**
- Funcion admin/support-cases/:id/resolve; reutiliza BE-09 y BE-11c
- El admin no conoce el codigo OTP

**Subtareas**
- [ ] Endpoint de resolucion
- [ ] Motivo obligatorio y catalogo de acciones
- [ ] Guarda de cierre con pendientes
- [ ] Escritura de auditoria

**Fuera de alcance:** -

### MOB-09 — [MOBILE] Adjuntar evidencia y seguir el caso en movil

> Como cliente, quiero adjuntar evidencia y seguir el caso en movil, para resolver problemas con la contratacion conservando el dinero retenido.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S6 (2026-11-16 -> 2026-11-27) · **Release:** F4 · **Backlog Order:** 53 · **Frente:** Movil (1,0) · **RQ:** RQ-23
- **Depende de:** BE-12|MOB-02

**Contexto.** El participante documenta el problema desde camara o archivos y el caso se actualiza al volver de segundo plano.

**Criterios de aceptacion**
- Dado la camara o el selector de archivos Cuando se usa Entonces los permisos se solicitan justo a tiempo
- Dado un adjunto Cuando se sube Entonces se valida MIME y tamano
- Dado la app en background Cuando vuelve Entonces el caso refresca su estado desde el backend

**Notas tecnicas**
- Image Picker/Document Picker; signed URLs

**Subtareas**
- [ ] Captura/seleccion de evidencia
- [ ] Permisos JIT
- [ ] Subida validada
- [ ] Refresco al foreground

**Fuera de alcance:** Chat en tiempo real

### WEB-09 — [WEB] Crear y seguir una incidencia

> Como cliente, quiero crear y seguir una incidencia, para resolver problemas con la contratacion conservando el dinero retenido.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S6 (2026-11-16 -> 2026-11-27) · **Release:** F4 · **Backlog Order:** 54 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-23
- **Depende de:** BE-12

**Contexto.** El participante aporta contexto y evidencias a soporte y sigue el estado en una linea de tiempo.

**Criterios de aceptacion**
- Dado el formulario Cuando se envia Entonces valida categoria y descripcion
- Dado adjuntos Cuando se suben Entonces cumplen limites de MIME y tamano
- Dado el caso Cuando avanza Entonces el timeline muestra estado, mensajes y respuestas

**Notas tecnicas**
- Paginas case-page.tsx; signed URLs para evidencias

**Subtareas**
- [ ] Formulario de caso
- [ ] Carga de adjuntos con limites
- [ ] Timeline de mensajes/estado
- [ ] Estados vacio/error

**Fuera de alcance:** Vista admin (WEB-10)

### WEB-13 — [WEB] Suspender usuarios y moderar servicios (admin)

> Como admin, quiero suspender usuarios y moderar servicios (admin), para resolver problemas con la contratacion conservando el dinero retenido.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Admin
- **Sprint sugerido:** S7 (2026-11-30 -> 2026-12-11) · **Release:** F4 · **Backlog Order:** 62 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-27
- **Depende de:** BE-13

**Contexto.** La administracion permite activar/desactivar pero falta suspension con motivo, auditoria y moderacion de servicios con evidencia.

**Criterios de aceptacion**
- Dado un usuario Cuando el admin lo suspende Entonces se registra motivo, responsable y evento de auditoria
- Dado un servicio reportado Cuando el admin lo modera Entonces puede desactivarlo adjuntando evidencia
- Dado una suspension Cuando esta activa Entonces el usuario no puede operar transacciones

**Notas tecnicas**
- Escribe audit_events; RLS/funcion valida autorizacion (is_admin no basta)

**Subtareas**
- [ ] Accion de suspension con motivo
- [ ] Moderacion de servicio con evidencia
- [ ] Efecto operativo de la suspension
- [ ] Auditoria

**Fuera de alcance:** Apelaciones / reingreso automatico

### WEB-10 — [WEB] Gestionar pagos e incidencias (admin)

> Como admin, quiero gestionar pagos e incidencias (admin), para resolver problemas con la contratacion conservando el dinero retenido.

- **Tipo:** Story · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Admin
- **Sprint sugerido:** S7 (2026-11-30 -> 2026-12-11) · **Release:** F4 · **Backlog Order:** 71 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-30
- **Depende de:** BE-08|BE-13

**Contexto.** El administrador opera excepciones desde colas priorizadas separadas para pagos y para casos, con confirmacion y motivo.

**Criterios de aceptacion**
- Dado la bandeja Cuando se abre Entonces hay filtros que separan pagos fallidos/retenidos de casos de soporte
- Dado una accion sensible Cuando se ejecuta Entonces exige confirmacion explicita y motivo
- Dado un item Cuando se revisa Entonces la UI muestra evidencia y eventos de auditoria

**Notas tecnicas**
- Paginas admin-payments-page.tsx y admin-cases-page.tsx

**Subtareas**
- [ ] Colas separadas con filtros
- [ ] Dialogos de confirmacion con motivo
- [ ] Panel de evidencia/auditoria
- [ ] Acciones de reembolso/resolucion

**Fuera de alcance:** Suspension de usuarios (WEB-13)

---

## EP-08 · Legal y consentimiento

**Resultado:** Terminos y politicas publicados con version identificable y aceptacion del usuario registrada sin sobrescritura.  
**Release/gate:** Gate 2 · **Sprints:** S1-S3 · **3 historias / 11 puntos**

### PO-05 — [PRODUCT] Preparar terminos y consentimientos para Chile

> Como cliente, quiero preparar terminos y consentimientos para Chile, para aceptar y consultar los mismos terminos que rigen el cobro.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S1 (2026-09-07 -> 2026-09-18) · **Release:** F1 · **Backlog Order:** 35 · **Frente:** Producto/UX (0,5) · **RQ:** RQ-31
- **Depende de:** PO-02|PO-03

**Contexto.** Antes de cobrar se requieren textos reales revisados legalmente, con version identificable y aceptacion trazable.

**Criterios de aceptacion**
- Dado los textos Cuando se preparan Entonces son revisados legalmente para Chile
- Dado cada version Cuando se publica Entonces tiene fecha e identificador unico
- Dado la aceptacion del usuario Cuando ocurre Entonces queda trazada con version y contexto

**Notas tecnicas**
- Insumo para DB-10 y WEB-11

**Subtareas**
- [ ] Redaccion de terminos/privacidad/reglas de cobro
- [ ] Revision legal
- [ ] Versionado e identificadores
- [ ] Definir puntos de captura del consentimiento

**Fuera de alcance:** Terminos multi-pais

### DB-10 — [DB] Versionar la aceptacion legal

> Como cliente, quiero versionar la aceptacion legal, para aceptar y consultar los mismos terminos que rigen el cobro.

- **Tipo:** Story · **Puntos:** 3 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Cliente
- **Sprint sugerido:** S3 (2026-10-05 -> 2026-10-16) · **Release:** F2 · **Backlog Order:** 36 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-31
- **Depende de:** PO-05|DB-01

**Contexto.** La plataforma debe demostrar que terminos acepto cada usuario y cuando.

**Criterios de aceptacion**
- Dado una aceptacion Cuando se guarda Entonces incluye usuario, version, contexto y fecha
- Dado una nueva aceptacion Cuando ocurre Entonces no sobrescribe las previas
- Dado el historico Cuando se consulta Entonces es reconstruible por usuario

**Notas tecnicas**
- Tabla legal_acceptances append-only; migracion 20260816000800

**Subtareas**
- [ ] Migracion de la tabla
- [ ] Politica append-only
- [ ] Indice por usuario/version

**Fuera de alcance:** Firma electronica avanzada

### WEB-11 — [WEB] Publicar legales versionados

> Como cliente, quiero publicar legales versionados, para aceptar y consultar los mismos terminos que rigen el cobro.

- **Tipo:** Story · **Puntos:** 3 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Cliente
- **Sprint sugerido:** S3 (2026-10-05 -> 2026-10-16) · **Release:** F2 · **Backlog Order:** 37 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-31
- **Depende de:** PO-05|DB-10

**Contexto.** Las paginas publicas muestran placeholder y no consumen legal_documents; el usuario debe leer la misma version que acepta.

**Criterios de aceptacion**
- Dado las paginas de terminos y privacidad Cuando se cargan Entonces consumen el documento publicado desde legal_documents
- Dado el checkout Cuando se muestra Entonces indica la version aplicable
- Dado la aceptacion Cuando el usuario continua Entonces queda registrada via DB-10

**Notas tecnicas**
- Elimina el contenido placeholder actual

**Subtareas**
- [ ] Conectar paginas publicas a la tabla
- [ ] Mostrar version en checkout/alta
- [ ] Registrar aceptacion
- [ ] Estados de carga/error

**Fuera de alcance:** Editor legal (ya existe en admin)

---

## EP-09 · Notificaciones y outbox

**Resultado:** Outbox transaccional con reintentos, plantillas de eventos criticos y push con deep links que refrescan el estado remoto.  
**Release/gate:** Gate 3 · **Sprints:** S3-S5 · **3 historias / 13 puntos**

### BE-14 — [BE] Crear el outbox transaccional

> Como sistema, quiero crear el outbox transaccional, para enterarse a tiempo de cada cambio relevante.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Sistema
- **Sprint sugerido:** S3 (2026-10-05 -> 2026-10-16) · **Release:** F2 · **Backlog Order:** 21 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-39
- **Depende de:** BE-01|DB-09

**Contexto.** Los emails y push deben persistirse antes de enviarse para poder reintentar sin perder eventos ni duplicar la notificacion final.

**Criterios de aceptacion**
- Dado un evento notificable Cuando ocurre Entonces el mensaje se persiste en notification_outbox antes de intentar el envio
- Dado un fallo de envio Cuando ocurre Entonces se reintenta con limite y backoff
- Dado varios reintentos Cuando alguno finalmente entrega Entonces no se duplica la notificacion

**Notas tecnicas**
- Tabla notification_outbox (user_id, channel, template, payload, status, attempts, available_at)

**Subtareas**
- [ ] Migracion de outbox
- [ ] Worker de despacho con backoff
- [ ] Idempotencia de entrega
- [ ] Metrica de cola

**Fuera de alcance:** Plantillas concretas (BE-20)

### MOB-10 — [MOBILE] Recibir push con deep links

> Como sistema, quiero recibir push con deep links, para enterarse a tiempo de cada cambio relevante.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Sistema
- **Sprint sugerido:** S5 (2026-11-02 -> 2026-11-13) · **Release:** F3 · **Backlog Order:** 30 · **Frente:** Movil (1,0) · **RQ:** RQ-39
- **Depende de:** BE-14|MOB-02

**Contexto.** El usuario quiere abrir directamente la accion pendiente desde una notificacion, y la app debe refrescar el estado real.

**Criterios de aceptacion**
- Dado un push Cuando se toca Entonces la app abre la ruta correcta por deep link
- Dado la app abierta desde el push Cuando carga Entonces reconsulta el backend y no confia en el texto del push
- Dado el token de push Cuando cambia o se revoca Entonces se actualiza en el backend

**Notas tecnicas**
- Expo Notifications; registro/revocacion de tokens

**Subtareas**
- [ ] Registro de token push
- [ ] Manejo de deep links
- [ ] Refresco de estado al abrir
- [ ] Rotacion/revocacion de token

**Fuera de alcance:** Notificaciones enriquecidas (imagenes, acciones)

### BE-20 — [BE] Plantillas de notificaciones transaccionales

> Como sistema, quiero plantillas de notificaciones transaccionales, para enterarse a tiempo de cada cambio relevante.

- **Tipo:** Task · **Puntos:** 3 · **Prioridad:** Normal · **Riesgo:** Medio · **Actor:** Sistema
- **Sprint sugerido:** S5 (2026-11-02 -> 2026-11-13) · **Release:** F3 · **Backlog Order:** 31 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-39
- **Depende de:** BE-14

**Contexto.** Faltan las plantillas de los eventos criticos del ciclo de contratacion, pago, confirmacion y soporte.

**Criterios de aceptacion**
- Dado los eventos del MVP Cuando se listan Entonces existen plantillas para solicitud recibida/aceptada/rechazada, recordatorio, pago confirmado/fallido, termino solicitado, confirmacion realizada, caso creado/respondido/resuelto y reembolso/liberacion
- Dado una plantilla Cuando se renderiza Entonces incluye un deep link a la pantalla exacta
- Dado el texto del push Cuando llega Entonces no es fuente de verdad: la app reconsulta el estado

**Notas tecnicas**
- Consumidas por el outbox y por MOB-10

**Subtareas**
- [ ] Catalogo de eventos -> plantilla
- [ ] Render con deep link
- [ ] Pruebas de render
- [ ] Localizacion es-CL

**Fuera de alcance:** Campanas de marketing

---

## EP-10 · App movil: base, tiendas y hardening

**Resultado:** Proyecto Expo propio (sin WebView), comportamiento con conectividad degradada, builds de tienda y publicacion cerrada.  
**Release/gate:** Gate 5 · **Sprints:** S7-S8 · **3 historias / 21 puntos**

### MOB-12 — [MOBILE] Comportamiento con conectividad degradada

> Como cliente, quiero comportamiento con conectividad degradada, para usar la plataforma desde una app movil propia.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** Normal · **Riesgo:** Medio · **Actor:** Cliente
- **Sprint sugerido:** S7 (2026-11-30 -> 2026-12-11) · **Release:** F4 · **Backlog Order:** 58 · **Frente:** Movil (1,0) · **RQ:** RQ-38
- **Depende de:** MOB-05

**Contexto.** La app debe conservar borradores no sensibles y nunca confirmar acciones financieras u OTP sin conexion.

**Criterios de aceptacion**
- Dado una perdida de conexion Cuando el usuario estaba llenando un formulario no sensible Entonces el borrador local se conserva
- Dado una accion financiera, OTP o de soporte Cuando no hay conexion Entonces no se confirma ni se encola automaticamente
- Dado que vuelve la conexion Cuando el usuario reintenta Entonces la accion se ejecuta solo con su confirmacion explicita

**Notas tecnicas**
- Sin cola automatica de pagos/confirmaciones para evitar duplicados

**Subtareas**
- [ ] Persistencia de borradores no sensibles
- [ ] Bloqueo de acciones sensibles offline
- [ ] Reintento manual
- [ ] Mensajes claros de estado

**Fuera de alcance:** Modo completamente offline

### MOB-13 — [MOBILE] Builds de tienda, deep links y hardening

> Como sistema, quiero builds de tienda, deep links y hardening, para usar la plataforma desde una app movil propia.

- **Tipo:** Task · **Puntos:** 8 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Sistema
- **Sprint sugerido:** S8 (2026-12-14 -> 2026-12-25) · **Release:** F5 · **Backlog Order:** 76 · **Frente:** Movil (1,0) · **RQ:** RQ-38
- **Depende de:** MOB-07|MOB-08|MOB-09

**Contexto.** Antes del piloto la app necesita builds reales, verificacion de deep links/push y endurecimiento de seguridad.

**Criterios de aceptacion**
- Dado EAS Cuando se generan builds Entonces existen artefactos de iOS y Android desde un unico proyecto
- Dado deep links y push Cuando se prueban en builds reales Entonces abren la pantalla correcta y refrescan estado
- Dado el threat model Cuando se aplica Entonces sesiones en SecureStore, PII redactada en crash reports y sin secretos de PSP en el cliente

**Notas tecnicas**
- Publicacion inicial por pruebas internas/cerradas
- Crash reporting y analytics minimos con consentimiento

**Subtareas**
- [ ] Configurar EAS build
- [ ] Verificar deep links/push en dispositivos
- [ ] Checklist de hardening
- [ ] Publicacion cerrada

**Fuera de alcance:** Publicacion publica en tiendas; Widgets / smartwatch

### QA-05 — [QA] Crear el E2E movil critico

> Como cliente, quiero crear el E2E movil critico, para usar la plataforma desde una app movil propia.

- **Tipo:** Task · **Puntos:** 8 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Cliente
- **Sprint sugerido:** S8 (2026-12-14 -> 2026-12-25) · **Release:** F5 · **Backlog Order:** 77 · **Frente:** QA/Seguridad (0,5) · **RQ:** RQ-37
- **Depende de:** MOB-07|MOB-09|PO-06

**Contexto.** Hay que comprobar los flujos criticos en builds reales con la herramienta elegida en PO-06.

**Criterios de aceptacion**
- Dado la suite Cuando corre Entonces auth, reserva, pago, OTP y soporte pasan en el iOS/Android objetivo
- Dado deep links y push Cuando se ejercitan Entonces se prueban dentro de la suite
- Dado el CI Cuando integra la suite Entonces un fallo bloquea el release del movil

**Notas tecnicas**
- Usa Maestro o Detox segun PO-06

**Subtareas**
- [ ] Escenarios auth/reserva/pago/OTP/soporte
- [ ] Pruebas de deep link/push
- [ ] Integracion al pipeline movil

**Fuera de alcance:** Cobertura de pantallas informativas

---

## EP-11 · Calidad, seguridad y observabilidad

**Resultado:** E2E por actor en web y movil, caos de pagos en sandbox, revision de seguridad prepiloto y logs/alertas de flujos criticos.  
**Release/gate:** Gate 5 · **Sprints:** S7-S9 · **5 historias / 31 puntos**

### WEB-12 — [WEB] Estados vacios/error y accesibilidad transversal

> Como sistema, quiero estados vacios/error y accesibilidad transversal, para confiar en que los flujos criticos estan probados y monitoreados.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** Normal · **Riesgo:** Medio · **Actor:** Sistema
- **Sprint sugerido:** S8 (2026-12-14 -> 2026-12-25) · **Release:** F4 · **Backlog Order:** 61 · **Frente:** Frontend Web (1,0) · **RQ:** RQ-08
- **Depende de:** WEB-05

**Contexto.** Varias pantallas carecen de estados vacio/error consistentes y de revision de accesibilidad.

**Criterios de aceptacion**
- Dado cada vista principal Cuando no hay datos o hay error Entonces muestra un estado consistente y accionable
- Dado navegacion por teclado y lector de pantalla Cuando se recorre un flujo critico Entonces los elementos tienen etiquetas y foco correctos
- Dado los estados Cuando se comunican Entonces no dependen solo del color

**Notas tecnicas**
- Aplica a checkout, confirmacion, soporte y dashboards

**Subtareas**
- [ ] Componentes de estado reutilizables
- [ ] Auditoria de accesibilidad de flujos criticos
- [ ] Correcciones de contraste/etiquetas

**Fuera de alcance:** Rediseno visual

### QA-04 — [QA] Crear el E2E web por actor

> Como cliente, quiero crear el E2E web por actor, para confiar en que los flujos criticos estan probados y monitoreados.

- **Tipo:** Task · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Cliente
- **Sprint sugerido:** S7 (2026-11-30 -> 2026-12-11) · **Release:** F4 · **Backlog Order:** 70 · **Frente:** QA/Seguridad (0,5) · **RQ:** RQ-37
- **Depende de:** WEB-09

**Contexto.** Playwright encuentra 0 pruebas; hay que verificar el flujo cliente-proveedor-admin de punta a punta.

**Criterios de aceptacion**
- Dado Playwright Cuando corre la suite Entonces cubre registro, reserva, pago, cierre, soporte y resena
- Dado cada caso Cuando se ejecuta Entonces usa fixtures aislados y datos propios
- Dado el CI Cuando integra la suite Entonces un fallo bloquea el merge

**Notas tecnicas**
- e2e/client-happy-path.spec.ts, e2e/support-hold.spec.ts

**Subtareas**
- [ ] Flujo feliz de cliente
- [ ] Flujo de proveedor
- [ ] Flujo de hold/soporte
- [ ] Fixtures aislados y CI

**Fuera de alcance:** E2E movil (QA-05)

### QA-06 — [QA] Ejecutar la revision de seguridad prepiloto

> Como sistema, quiero ejecutar la revision de seguridad prepiloto, para confiar en que los flujos criticos estan probados y monitoreados.

- **Tipo:** Task · **Puntos:** 8 · **Prioridad:** Urgent · **Riesgo:** Critico · **Actor:** Sistema
- **Sprint sugerido:** S9 (2026-12-28 -> 2027-01-08) · **Release:** F5 · **Backlog Order:** 78 · **Frente:** QA/Seguridad (0,5) · **RQ:** RQ-40
- **Depende de:** QA-02|QA-03c

**Contexto.** El negocio no debe lanzar con hallazgos criticos conocidos.

**Criterios de aceptacion**
- Dado la revision Cuando se ejecuta Entonces cubre secretos, RLS, dependencias y Storage
- Dado los hallazgos Cuando se clasifican Entonces no quedan criticos abiertos
- Dado los hallazgos altos Cuando se registran Entonces tienen dueno y fecha

**Notas tecnicas**
- Incluye advisors de Supabase y pentest acotado

**Subtareas**
- [ ] Escaneo de secretos y dependencias
- [ ] Revision de RLS y Storage
- [ ] Pentest acotado
- [ ] Informe con severidades y duenos

**Fuera de alcance:** Auditoria externa formal

### QA-09 — [QA] Observabilidad: logs estructurados y alertas

> Como sistema, quiero observabilidad: logs estructurados y alertas, para confiar en que los flujos criticos estan probados y monitoreados.

- **Tipo:** Story · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Sistema
- **Sprint sugerido:** S9 (2026-12-28 -> 2027-01-08) · **Release:** F5 · **Backlog Order:** 81 · **Frente:** QA/Seguridad (0,5) · **RQ:** RQ-40
- **Depende de:** BE-08|BE-11c

**Contexto.** No hay logs estructurados ni alertas; los flujos de dinero necesitan senales operativas.

**Criterios de aceptacion**
- Dado una operacion critica Cuando ocurre Entonces emite un log estructurado con correlation/idempotency id y sin PII sensible
- Dado un webhook fallido, conciliacion divergente, reembolso fallido o payout detenido Cuando sucede Entonces se dispara una alerta
- Dado un incidente Cuando se investiga Entonces los logs permiten reconstruir la secuencia

**Notas tecnicas**
- Define destinos de alerta y umbrales

**Subtareas**
- [ ] Formato de log estructurado
- [ ] Instrumentar Edge Functions criticas
- [ ] Reglas de alerta
- [ ] Prueba de disparo de alertas

**Fuera de alcance:** APM completo / tracing distribuido

### BE-21 — [BE] Hardening del backend: rate limits y alertas de payout

> Como sistema, quiero hardening del backend: rate limits y alertas de payout, para confiar en que los flujos criticos estan probados y monitoreados.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Sistema
- **Sprint sugerido:** S9 (2026-12-28 -> 2027-01-08) · **Release:** F5 · **Backlog Order:** 83 · **Frente:** Backend + BD (1,0) · **RQ:** RQ-40
- **Depende de:** QA-09

**Contexto.** Antes del piloto faltan limites de tasa en endpoints sensibles y alertas especificas de payout detenido.

**Criterios de aceptacion**
- Dado un endpoint sensible Cuando recibe trafico anomalo Entonces aplica rate-limit y responde 429
- Dado un payout detenido mas de un umbral Cuando se supera Entonces se emite alerta con contexto
- Dado el hardening Cuando se revisa Entonces no introduce vulnerabilidades nuevas altas

**Notas tecnicas**
- Complementa BE-01 y QA-09

**Subtareas**
- [ ] Rate-limit por endpoint/actor
- [ ] Alertas de payout/hold prolongado
- [ ] Revision de cabeceras de seguridad
- [ ] Pruebas de carga basicas

**Fuera de alcance:** WAF / proteccion DDoS gestionada

---

## EP-12 · Piloto y operacion

**Resultado:** Runbooks de pago y soporte probados, UAT medido y decision go/no-go con evidencia.  
**Release/gate:** Gate 5 · **Sprints:** S9-S9 · **3 historias / 13 puntos**

### QA-07 — [QA] Validar los runbooks operativos

> Como admin, quiero validar los runbooks operativos, para lanzar el piloto con evidencia para decidir.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Admin
- **Sprint sugerido:** S9 (2026-12-28 -> 2027-01-08) · **Release:** F5 · **Backlog Order:** 79 · **Frente:** QA/Seguridad (0,5) · **RQ:** RQ-30
- **Depende de:** BE-08|BE-09|BE-13

**Contexto.** Operaciones debe poder resolver fallos de pago y soporte de forma repetible antes del piloto.

**Criterios de aceptacion**
- Dado una conciliacion divergente simulada Cuando se sigue el runbook Entonces se resuelve y se registra tiempo y evidencia
- Dado un reembolso fallido simulado Cuando se sigue el runbook Entonces se completa la recuperacion
- Dado una incidencia con hold Cuando se practica Entonces la resolucion queda auditada

**Notas tecnicas**
- docs/runbooks/payments.md, support.md, incidents.md

**Subtareas**
- [ ] Redactar runbooks
- [ ] Simulacro de conciliacion divergente
- [ ] Simulacro de reembolso fallido
- [ ] Registro de evidencia

**Fuera de alcance:** Automatizacion de la operacion

### QA-08 — [QA] Ejecutar UAT y el gate del piloto

> Como sistema, quiero ejecutar UAT y el gate del piloto, para lanzar el piloto con evidencia para decidir.

- **Tipo:** Task · **Puntos:** 5 · **Prioridad:** High · **Riesgo:** Alto · **Actor:** Sistema
- **Sprint sugerido:** S9 (2026-12-28 -> 2027-01-08) · **Release:** F5 · **Backlog Order:** 80 · **Frente:** QA/Seguridad (0,5) · **RQ:** RQ-40
- **Depende de:** WEB-10|MOB-11

**Contexto.** Producto necesita una decision go/no-go basada en evidencia medida.

**Criterios de aceptacion**
- Dado los criterios de salida Cuando se evaluan Entonces todos estan medidos con datos
- Dado los defectos Cuando se revisan Entonces P0 y P1 estan cerrados
- Dado soporte y monitoreo Cuando arranca el piloto Entonces estan disponibles y con dueno

**Notas tecnicas**
- Criterios de exito del piloto del diseno aprobado

**Subtareas**
- [ ] Plan de UAT por actor
- [ ] Medicion de criterios de salida
- [ ] Triage final de defectos
- [ ] Acta go/no-go

**Fuera de alcance:** Expansion post-piloto

### PO-07 — [PRODUCT] Tablero de metricas del piloto

> Como producto, quiero tablero de metricas del piloto, para lanzar el piloto con evidencia para decidir.

- **Tipo:** Task · **Puntos:** 3 · **Prioridad:** Normal · **Riesgo:** Medio · **Actor:** Producto
- **Sprint sugerido:** S9 (2026-12-28 -> 2027-01-08) · **Release:** F5 · **Backlog Order:** 82 · **Frente:** Producto/UX (0,5) · **RQ:** RQ-40
- **Depende de:** QA-08

**Contexto.** El piloto necesita un tablero con las metricas definidas en el roadmap para sostener el go/no-go y el seguimiento.

**Criterios de aceptacion**
- Dado las metricas del piloto Cuando se instrumenta Entonces se cubren activacion de proveedores, conversion catalogo->solicitud->pago, aceptacion, servicios confirmados sin incidencia, tiempo a confirmacion/liberacion, incidencias por 100 contrataciones, reembolsos y crash-free movil
- Dado el tablero Cuando se abre Entonces muestra Done/Total del backlog, bloqueos y avance por epica
- Dado una metrica fuera de umbral Cuando ocurre Entonces queda visible para la decision

**Notas tecnicas**
- Se puede montar como Dashboard de ClickUp + analitica de producto

**Subtareas**
- [ ] Definir fuentes de datos
- [ ] Construir el tablero
- [ ] Umbrales y alertas de negocio

**Fuera de alcance:** Analitica avanzada / cohortes
