# Arquitectura objetivo del MVP

## Vista general

```mermaid
flowchart LR
    W["Web React"] --> A["Supabase Auth"]
    M["App React Native/Expo"] --> A
    W --> D["Data API + RLS"]
    M --> D
    W --> F["Edge Functions"]
    M --> F
    F --> P["Proveedor de pagos"]
    P --> H["Webhook firmado"]
    H --> F
    F --> DB["Postgres"]
    D --> DB
    F --> S["Storage privado/público controlado"]
    F --> N["Email / Push"]
    DB --> O["Outbox + auditoría"]
```

## Fronteras

### Frontend web

- Renderizar flujos públicos, cliente, proveedor y administrador.
- Validación de experiencia, nunca autorización final.
- React Query para estado remoto.
- Lazy loading por área.
- Checkout según SDK/flujo alojado del PSP elegido.
- No posee secretos ni `service_role`.

### Aplicación móvil

- Experiencia nativa y navegación propia.
- Sesión en almacenamiento seguro.
- Push, cámara, selección de archivos y enlaces profundos.
- Mismos endpoints y estados que web.
- Sin WebView para replicar la aplicación completa.

### Backend

- Edge Functions autenticadas para comandos sensibles.
- Webhook público únicamente con firma PSP validada.
- Idempotency key para crear pago, capturar/liberar, reembolsar y consumir webhook.
- Autorización por actor y estado esperado.
- Operaciones de base de datos cortas; llamadas externas fuera de locks.
- Outbox para notificaciones y reintentos.

### Base de datos

- Fuente de verdad de estados y montos.
- RLS en todas las tablas expuestas.
- Funciones críticas fuera del esquema expuesto cuando corresponda.
- Índices en FKs, columnas RLS y filtros operativos.
- Restricciones de integridad y unicidad.
- Auditoría append-only para eventos sensibles.

## Modelo de dominio

### Tablas existentes a recuperar o crear

- `profiles`
- `provider_profiles`
- `categories`
- `services`
- `availability`
- `bookings`
- `reviews`
- `legal_documents`

### Tablas nuevas

| Tabla | Responsabilidad | Campos mínimos |
|---|---|---|
| `provider_payment_accounts` | Vincular proveedor con PSP | provider_id, provider, external_account_id, onboarding_status, charges_enabled, payouts_enabled |
| `payments` | Estado financiero de una reserva | booking_id, provider, external_payment_id, currency, gross_amount, platform_fee, processor_fee, provider_net, status, idempotency_key |
| `payment_events` | Ledger de webhooks | payment_id, external_event_id unique, type, payload_hash, received_at, processed_at, result |
| `service_confirmations` | Confirmación de término | booking_id unique, status, code_hash, expires_at, failed_attempts, requested_by, confirmed_by, confirmed_at |
| `support_cases` | Incidencia asociada | booking_id, opened_by, category, status, severity, payout_hold, assigned_to, resolution, resolved_at |
| `support_messages` | Conversación asíncrona | case_id, author_id, body, created_at |
| `support_attachments` | Evidencias | case_id, uploaded_by, storage_path, mime_type, size_bytes |
| `audit_events` | Trazabilidad inmutable | actor_id, actor_kind, aggregate_type, aggregate_id, event_type, metadata, created_at |
| `notification_outbox` | Entrega confiable | user_id, channel, template, payload, status, attempts, available_at |

Montos CLP se almacenan como enteros positivos con `currency = 'CLP'`. No se usa punto flotante ni el tipo PostgreSQL `money`.

## Estados separados

### Contratación

`requested → accepted → in_progress → completion_requested → completed`

Salidas: `rejected`, `cancelled`.

### Pago

`not_started → pending → authorized_or_held → paid → release_pending → released`

Salidas: `failed`, `cancelled`, `refund_pending`, `partially_refunded`, `refunded`, `disputed`.

Los nombres definitivos se ajustan al PSP; la UI usa lenguaje comprensible y no expone jerga del proveedor.

### Confirmación

`not_requested → pending → confirmed`

Salidas: `expired`, `blocked_by_case`, `admin_resolved`.

### Soporte

`open → awaiting_user|awaiting_provider|under_review → resolved → closed`

## Flujo transaccional principal

```mermaid
sequenceDiagram
    participant C as Cliente
    participant B as Backend
    participant PSP as PSP
    participant P as Proveedor
    participant DB as Postgres

    C->>B: Crear reserva con idempotency key
    B->>DB: Reservar slot y crear booking
    C->>B: Iniciar pago
    B->>PSP: Crear orden/pago
    PSP-->>B: Estado inicial
    PSP->>B: Webhook firmado
    B->>DB: Registrar evento y actualizar pago
    P->>B: Aceptar e iniciar servicio
    P->>B: Solicitar término
    B->>DB: Crear confirmación + hash
    B-->>C: Mostrar código temporal
    C-->>P: Comunicar código tras revisar
    P->>B: Confirmar con código
    B->>DB: Confirmar atómicamente
    B->>PSP: Capturar/transferir/liberar según integración
    PSP->>B: Webhook final
    B->>DB: Marcar released y auditar
```

## Reglas de confirmación

- Código aleatorio de seis dígitos generado con CSPRNG.
- Hash con sal/pepper server-side; nunca texto plano persistido.
- Validez sugerida: 30 minutos, configurable.
- Cinco intentos máximos; luego requiere regeneración o soporte.
- Solo proveedor de la reserva puede enviar el código.
- Solo cliente de la reserva puede verlo o confirmar directamente.
- No se confirma si hay caso con `payout_hold = true`.
- La operación usa comparación de estado esperado para impedir doble confirmación.
- El administrador no conoce el código; resuelve mediante acción separada y auditada.

## Soporte y seguridad

- Adjuntos con MIME y tamaño permitidos, rutas por caso y políticas RLS.
- Presigned/signed URLs para evidencias privadas.
- Casos de seguridad muestran orientación de emergencia; la plataforma no reemplaza servicios de emergencia.
- El cliente no puede editar evidencia del proveedor y viceversa.
- Solo participantes y soporte autorizado acceden al caso.
- Toda resolución financiera exige motivo y evento de auditoría.

## RLS mínima

- Catálogo: lectura pública únicamente de servicios/proveedores activos y campos explícitamente públicos.
- Reservas: cliente y proveedor participantes; escrituras críticas solo por función backend.
- Pagos: cada parte ve un DTO limitado; datos PSP sensibles solo backend/admin.
- Casos: participantes y rol soporte; adjuntos siguen la misma pertenencia.
- Administración: `is_admin` no basta como defensa de cliente; RLS/función valida autorización.
- Políticas con `(select auth.uid())`, índices en columnas de pertenencia y `USING` + `WITH CHECK` para updates.

## Índices mínimos

- `bookings(client_id, scheduled_at desc)`
- `bookings(provider_id, status, scheduled_at)`
- `availability(provider_id, weekday)`
- `services(provider_id, is_active)`
- `services(category_id, is_active, created_at desc)`
- `payments(booking_id)` unique donde corresponda
- `payments(status, updated_at)` para conciliación
- `payment_events(external_event_id)` unique
- `support_cases(booking_id, status)`
- `support_cases(assigned_to, status, created_at)`
- Todos los FKs sin índice cubriente deben revisarse.

## Contratos backend iniciales

| Comando | Actor | Resultado |
|---|---|---|
| `POST /bookings` | Cliente | Booking y slot reservados idempotentemente |
| `POST /bookings/:id/accept` | Proveedor | Estado aceptado si cumple precondiciones |
| `POST /payments/checkout` | Cliente | Sesión/orden del PSP |
| `POST /payment-webhook` | PSP | Evento aceptado una vez |
| `POST /bookings/:id/start` | Proveedor | Servicio en curso |
| `POST /bookings/:id/request-completion` | Proveedor | Confirmación pendiente y notificación |
| `POST /bookings/:id/confirm-completion` | Cliente o proveedor con OTP | Confirmación y liberación iniciada |
| `POST /support-cases` | Participante | Caso abierto y hold aplicado según categoría |
| `POST /support-cases/:id/messages` | Participante/soporte | Mensaje y notificación |
| `POST /admin/support-cases/:id/resolve` | Admin soporte | Resolución y acción financiera auditada |

## Calidad y observabilidad

- Unitarias para estados, montos, códigos y políticas de cancelación.
- Pruebas SQL para RLS por actor y casos negativos.
- Integración de Edge Functions contra Supabase local/sandbox.
- Contract tests para web y móvil.
- E2E web con Playwright; móvil con Maestro o Detox según spike.
- Pruebas sandbox PSP con webhooks duplicados, fuera de orden y reintentos.
- Logs estructurados con correlation/idempotency ID sin PII sensible.
- Alertas: webhook fallido, conciliación divergente, reembolso fallido y payout detenido.

