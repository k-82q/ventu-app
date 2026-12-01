# Modelo entidad-relación

Un diagrama por dominio. Se muestran llaves, estados y relaciones; el detalle de columnas está en el [diccionario de datos](diccionario-datos.md).

## Identidad y catálogo

```mermaid
erDiagram
    profiles {
        uuid id PK
        uuid default_comuna_id FK
    }
    provider_profiles {
        uuid profile_id PK
        uuid comuna_id FK
    }
    provider_credentials {
        uuid id PK
        uuid provider_id FK
        text kind
        credential_status status
    }
    provider_bank_accounts {
        uuid provider_id PK
    }
    addresses {
        uuid id PK
        uuid profile_id FK
        uuid comuna_id FK
    }
    comunas {
        uuid id PK
    }
    categories {
        uuid id PK
        uuid parent_id FK
    }
    services {
        uuid id PK
        uuid provider_id FK
        uuid category_id FK
    }
    availability {
        uuid id PK
        uuid provider_id FK
    }
    reviews {
        uuid id PK
        uuid booking_id FK
        uuid client_id FK
        uuid provider_id FK
    }
    comunas ||--o{ addresses : "comuna_id"
    profiles ||--o{ addresses : "profile_id"
    profiles ||--o{ availability : "provider_id"
    categories ||--o{ categories : "parent_id"
    comunas ||--o{ profiles : "default_comuna_id"
    profiles ||--o{ profiles : "suspended_by"
    profiles ||--o{ provider_bank_accounts : "provider_id"
    profiles ||--o{ provider_credentials : "provider_id"
    profiles ||--o{ provider_credentials : "verified_by"
    comunas ||--o{ provider_profiles : "comuna_id"
    profiles ||--o{ provider_profiles : "profile_id"
    bookings ||--o{ reviews : "booking_id"
    profiles ||--o{ reviews : "client_id"
    profiles ||--o{ reviews : "provider_id"
    categories ||--o{ services : "category_id"
    profiles ||--o{ services : "provider_id"
```

## Reservas y conformidad

```mermaid
erDiagram
    bookings {
        uuid id PK
        uuid service_id FK
        uuid client_id FK
        uuid provider_id FK
        uuid address_id FK
        booking_status status
    }
    booking_events {
        uuid id PK
        uuid booking_id FK
        uuid actor_id FK
    }
    service_confirmations {
        uuid id PK
        uuid booking_id FK
        text status
    }
    idempotency_keys {
        text key PK
        uuid profile_id FK
        text status
    }
    profiles ||--o{ booking_events : "actor_id"
    bookings ||--o{ booking_events : "booking_id"
    profiles ||--o{ bookings : "client_id"
    profiles ||--o{ bookings : "provider_id"
    profiles ||--o{ idempotency_keys : "profile_id"
    bookings ||--o{ service_confirmations : "booking_id"
    profiles ||--o{ service_confirmations : "confirmed_by"
    profiles ||--o{ service_confirmations : "requested_by"
```

## Pagos, custodia y ledger

```mermaid
erDiagram
    payments {
        uuid id PK
        uuid booking_id FK
        payment_ledger_status status
    }
    payment_methods {
        uuid id PK
        uuid profile_id FK
    }
    payment_events {
        uuid id PK
        uuid payment_id FK
        text external_event_id
    }
    payment_refunds {
        uuid id PK
        uuid payment_id FK
        uuid actor_id FK
        refund_operation_status status
    }
    payment_audit_events {
        uuid id PK
        uuid payment_id FK
        text external_event_id
    }
    payouts {
        uuid id PK
        uuid provider_id FK
        payout_status status
    }
    payout_release_intents {
        uuid id PK
        uuid booking_id FK
        uuid payment_id FK
        uuid provider_id FK
        manual_release_status status
    }
    payout_release_audit_events {
        uuid id PK
        uuid booking_id FK
        uuid intent_id FK
        uuid actor_id FK
    }
    provider_obligations {
        uuid id PK
        uuid payment_id FK
        uuid provider_id FK
        provider_obligation_status status
    }
    ledger_accounts {
        uuid id PK
        ledger_account_kind kind
        uuid owner_id FK
    }
    ledger_entries {
        uuid id PK
        uuid booking_id FK
        uuid account_id FK
    }
    webhook_events {
        uuid id PK
        text event_id
    }
    reconciliation_reports {
        uuid id PK
        text status
    }
    reconciliation_items {
        uuid id PK
        uuid report_id FK
        uuid payment_id FK
    }
    profiles ||--o{ ledger_accounts : "owner_id"
    ledger_accounts ||--o{ ledger_entries : "account_id"
    bookings ||--o{ ledger_entries : "booking_id"
    payments ||--o{ payment_audit_events : "payment_id"
    payments ||--o{ payment_events : "payment_id"
    profiles ||--o{ payment_methods : "profile_id"
    profiles ||--o{ payment_refunds : "actor_id"
    payments ||--o{ payment_refunds : "payment_id"
    bookings ||--o{ payments : "booking_id"
    profiles ||--o{ payout_release_audit_events : "actor_id"
    bookings ||--o{ payout_release_audit_events : "booking_id"
    payout_release_intents ||--o{ payout_release_audit_events : "intent_id"
    profiles ||--o{ payout_release_intents : "approved_by"
    bookings ||--o{ payout_release_intents : "booking_id"
    payments ||--o{ payout_release_intents : "payment_id"
    profiles ||--o{ payout_release_intents : "provider_id"
    profiles ||--o{ payout_release_intents : "requested_by"
    profiles ||--o{ payouts : "provider_id"
    payments ||--o{ provider_obligations : "payment_id"
    profiles ||--o{ provider_obligations : "provider_id"
    payments ||--o{ reconciliation_items : "payment_id"
    reconciliation_reports ||--o{ reconciliation_items : "report_id"
```

## Soporte, legal y notificaciones

```mermaid
erDiagram
    support_cases {
        uuid id PK
        uuid booking_id FK
        case_status status
    }
    case_messages {
        uuid id PK
        uuid case_id FK
        uuid author_id FK
    }
    case_attachments {
        uuid id PK
        uuid case_id FK
        uuid message_id FK
    }
    case_evidence_staging {
        uuid id PK
        uuid booking_id FK
        uuid owner_id FK
        text status
    }
    support_case_resolutions {
        uuid id PK
        uuid case_id FK
        uuid actor_id FK
        uuid financial_operation_id FK
    }
    support_case_audit_events {
        uuid id PK
        uuid case_id FK
        uuid resolution_id FK
        uuid actor_id FK
    }
    legal_documents {
        text slug PK
        text version PK
        text status
    }
    legal_acceptances {
        uuid id PK
        uuid user_id FK
    }
    notifications {
        uuid id PK
        uuid profile_id FK
        notification_kind kind
        uuid outbox_event_id FK
    }
    notification_prefs {
        uuid profile_id PK
        text key PK
    }
    device_push_tokens {
        uuid id PK
        uuid profile_id FK
    }
    outbox_events {
        uuid id PK
        text status
        uuid source_event_id FK
        uuid recipient_id FK
        text provider_message_id
        uuid source_payment_refund_id FK
    }
    admin_moderation_audit_events {
        uuid id PK
        uuid actor_id FK
        uuid target_profile_id FK
        uuid service_id FK
    }
    admin_moderation_idempotency {
        uuid actor_id PK
        text command PK
        text idempotency_key PK
    }
    profiles ||--o{ admin_moderation_audit_events : "actor_id"
    profiles ||--o{ admin_moderation_audit_events : "target_profile_id"
    profiles ||--o{ admin_moderation_idempotency : "actor_id"
    support_cases ||--o{ case_attachments : "case_id"
    case_messages ||--o{ case_attachments : "message_id"
    bookings ||--o{ case_evidence_staging : "booking_id"
    profiles ||--o{ case_evidence_staging : "owner_id"
    profiles ||--o{ case_messages : "author_id"
    support_cases ||--o{ case_messages : "case_id"
    profiles ||--o{ device_push_tokens : "profile_id"
    legal_documents ||--o{ legal_acceptances : "document_slug, version"
    profiles ||--o{ legal_acceptances : "user_id"
    profiles ||--o{ notification_prefs : "profile_id"
    outbox_events ||--o{ notifications : "outbox_event_id"
    profiles ||--o{ notifications : "profile_id"
    profiles ||--o{ outbox_events : "recipient_id"
    profiles ||--o{ support_case_audit_events : "actor_id"
    support_cases ||--o{ support_case_audit_events : "case_id"
    support_case_resolutions ||--o{ support_case_audit_events : "resolution_id"
    profiles ||--o{ support_case_resolutions : "actor_id"
    support_cases ||--o{ support_case_resolutions : "case_id"
    bookings ||--o{ support_cases : "booking_id"
    profiles ||--o{ support_cases : "opened_by"
```
