# Database diagram (ERD)

Main columns only. Full tables: `database/ev_pathway_schema.sql`, `ev_pathway_rent_and_steps.sql` and `ev_pathway_driver_side.sql`.

![ERD](erd.png)

The same diagram as Mermaid, so GitHub draws it too:

```mermaid
erDiagram
    partners ||--o{ api_keys : "has"
    partners ||--o{ profiles : "staff users"
    partners ||--o{ loan_products : "bank offers"
    partners ||--o{ ev_models : "maker sells"
    partners ||--o{ webhooks : "has"
    partners ||--o{ events : "receives"
    drivers ||--o{ driver_documents : "uploads"
    drivers ||--o{ income_reports : "has"
    drivers ||--o{ applications : "applies"
    loan_products |o--o{ applications : "loan plan"
    ev_models ||--o{ applications : "for EV"
    income_reports ||--o{ applications : "shared"
    applications ||--o{ consents : "driver agrees"
    applications ||--o| handovers : "EV handed over"
    applications ||--o{ events : "changes"
    webhooks ||--o{ webhook_deliveries : "tries"
    partners ||--o{ maker_offers : "maker offers"
    ev_models ||--o{ maker_offers : "for"
    maker_offers |o--o{ applications : "rent / rtb plan"
    applications ||--o| trade_in_checks : "old vehicle"
    applications ||--o{ payments : "daily payment"

    events ||--o{ webhook_deliveries : "sent as"

    partners {
        uuid id PK
        text type "bank or ev_maker"
        text legal_name
        text status
        timestamptz live_enabled_at
    }
    profiles {
        uuid user_id PK
        text role
        uuid partner_id FK
    }
    api_keys {
        uuid id PK
        uuid partner_id FK
        text key_prefix
        text key_hash
        boolean is_test
    }
    loan_products {
        uuid id PK
        uuid bank_id FK
        text name
        numeric rate_min_pct
        numeric rate_max_pct
        int_array term_months
    }
    ev_models {
        uuid id PK
        uuid maker_id FK
        text model_name
        numeric price_usd
        numeric rent_per_day_usd
        int stock
    }
    drivers {
        uuid id PK
        text grab_driver_id
        text full_name
        text phone
        boolean is_test
        uuid user_id "driver app login"
    }
    driver_documents {
        uuid id PK
        uuid driver_id FK
        text doc_type
    }
    income_reports {
        uuid id PK
        uuid driver_id FK
        int months_on_grab
        numeric avg_monthly_earnings_usd
        numeric rating
    }
    applications {
        uuid id PK
        uuid driver_id FK
        uuid loan_product_id FK "null for rent"
        uuid ev_model_id FK
        uuid income_report_id FK
        uuid maker_offer_id FK
        text plan "loan, rent, rtb, trade_in"
        text status
        numeric offered_rate_pct
    }
    consents {
        uuid id PK
        uuid application_id FK
        timestamptz revoked_at
    }
    handovers {
        uuid id PK
        uuid application_id FK
        date handover_date
        text plate_number
    }
    events {
        bigint id PK
        uuid partner_id FK
        uuid application_id FK
        text type
    }
    webhooks {
        uuid id PK
        uuid partner_id FK
        text url
        text secret
    }
    webhook_deliveries {
        bigint id PK
        uuid webhook_id FK
        bigint event_id FK
        text status
        int attempts
    }
    audit_log {
        bigint id PK
        uuid actor_partner
        text action
        jsonb new_data
    }
    maker_offers {
        uuid id PK
        uuid maker_id FK
        uuid ev_model_id FK
        numeric rent_daily_usd
        numeric rtb_daily_usd
        int rtb_months
        int trial_days
        numeric deposit_usd
    }
    trade_in_checks {
        uuid id PK
        uuid application_id FK
        text old_vehicle
        numeric value_usd
        text result
    }
    payments {
        bigint id PK
        uuid application_id FK
        date paid_on
        numeric amount_usd
        text source "partner"
        text reference
        text recorded_by
        timestamptz removed_at
    }
```
