# Database diagram (ERD)

26 tables in Postgres, in two schemas: `public` (requests, offers and partners) and `hosting` (sign-in and files). Checked against the running database on 28 December 2026.

![All tables and how they connect](erd.png)

## How to read it

| Sign | Meaning |
| --- | --- |
| `\|\|` | Exactly one |
| `\|o` | One or none |
| `o{` | None, one or many |
| Solid line | A foreign key: the database enforces it |
| Dotted line | The server matches the values, but there is no foreign key |
| PK, FK, UK | Primary key, foreign key, unique |

## All tables

```mermaid
erDiagram
    accounts ||--o| driver_profiles : "driver details"
    loan_products |o--o{ offer_files : "has files"
    ev_models |o--o{ offer_files : "has files"
    partners ||--o{ partner_keys : "keeps"
    accounts ||--o{ sessions : "signed in"
    partners ||--o{ api_keys : "signs in with"
    drivers ||--o{ applications : "applies"
    loan_products |o--o{ applications : "asked for"
    ev_models ||--o{ applications : "for this EV"
    income_reports ||--o{ applications : "shared in"
    maker_offers |o--o{ applications : "used in"
    applications ||--o{ consents : "driver agrees"
    drivers ||--o{ driver_documents : "uploads"
    partners ||--o{ ev_models : "maker sells"
    partners ||--o{ events : "is told"
    applications ||--o{ events : "causes"
    applications ||--o| handovers : "EV given"
    drivers ||--o{ income_reports : "earnings"
    partners ||--o{ loan_products : "bank offers"
    partners ||--o{ maker_offers : "maker offers"
    ev_models ||--o{ maker_offers : "priced in"
    applications ||--o{ payments : "repaid by"
    partners |o--o{ profiles : "staff"
    applications ||--o| trade_in_checks : "old vehicle"
    webhooks ||--o{ webhook_deliveries : "tries"
    events ||--o{ webhook_deliveries : "sent as"
    partners ||--o{ webhooks : "has"
    partners |o..o{ accounts : "partner_id"
    driver_profiles |o..o| drivers : "grab_driver_id"
    grab_driver_records |o..o| accounts : "phone"
    referral_codes
    audit_log
    portal_state
```

`referral_codes`, `audit_log` and `portal_state` have no foreign keys to other tables here.

## Partners and what they offer

Banks and EV makers are both rows in `partners`. A bank adds `loan_products`, an EV maker adds `ev_models`.

| Table | Schema | What it keeps |
| --- | --- | --- |
| `partners` | public | Banks and EV makers |
| `profiles` | public | Staff users for Supabase sign-in |
| `api_keys` | public | Partner API keys, stored as a hash |
| `partner_keys` | hosting | The same keys, encrypted, so the portal can show them |
| `loan_products` | public | Loans a bank offers, and its rules |
| `ev_models` | public | EVs a maker sells or rents, with stock |
| `maker_offers` | public | Separate rent and rent-to-buy prices |
| `offer_files` | hosting | Pictures and PDFs on an offer |

```mermaid
erDiagram
    loan_products |o--o{ offer_files : "has files"
    ev_models |o--o{ offer_files : "has files"
    partners ||--o{ partner_keys : "keeps"
    partners ||--o{ api_keys : "signs in with"
    partners ||--o{ ev_models : "maker sells"
    partners ||--o{ loan_products : "bank offers"
    partners ||--o{ maker_offers : "maker offers"
    ev_models ||--o{ maker_offers : "priced in"
    partners |o--o{ profiles : "staff"
    partners {
        uuid id PK
        partner_type type "bank, ev_maker"
        text legal_name
        text licence_no "PORTAL- plus the portal id"
        text contact_name
        text contact_phone
        text contact_email
        text api_contact
        text showroom_address
        partner_status status "pending, approved, suspended"
        uuid approved_by
        timestamptz approved_at
        timestamptz live_enabled_at "empty until Grab turns it on"
        timestamptz created_at
    }
    profiles {
        uuid user_id PK
        user_role role "grab_staff, partner_user"
        uuid partner_id FK
        text full_name
        timestamptz created_at
    }
    api_keys {
        uuid id PK
        uuid partner_id FK
        text key_prefix UK
        text key_hash
        boolean is_test
        uuid created_by
        timestamptz created_at
        timestamptz last_used_at
        timestamptz revoked_at
    }
    partner_keys {
        uuid partner_id PK, FK
        text mode PK "test, live"
        text sealed "encrypted API key"
    }
    loan_products {
        uuid id PK
        uuid bank_id FK
        text name
        numeric rate_min_pct
        numeric rate_max_pct
        int_array term_months
        numeric max_amount_usd
        int min_months_on_grab
        numeric min_monthly_earnings_usd
        text_array documents_needed
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
        numeric down_payment_pct
        numeric max_share_pct
        numeric min_rating
        int answer_days
        text_array vehicle_types
    }
    ev_models {
        uuid id PK
        uuid maker_id FK
        text model_name
        vehicle_type vehicle_type
        numeric price_usd
        int battery_warranty_months
        numeric rent_per_day_usd
        int stock
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
        int range_km
        numeric battery_kwh
        numeric rtb_per_day_usd
        int rtb_months
        int trial_days
        numeric deposit_usd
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
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    offer_files {
        uuid id PK
        uuid loan_product_id FK "this or ev_model_id"
        uuid ev_model_id FK "this or loan_product_id"
        text name
        text type
        int size
        bytea bytes
        text added_by
        timestamptz added_at
    }
```

## Drivers and requests

`applications` is the centre of the database: one row for each loan or rental a driver asks for.

| Table | Schema | What it keeps |
| --- | --- | --- |
| `drivers` | public | Drivers who sent a request |
| `driver_documents` | public | ID and licence photos |
| `income_reports` | public | Earnings shown to the partner, copied when the driver applies |
| `applications` | public | Loan, rent and rent-to-buy requests |
| `consents` | public | The driver agreed to share earnings |
| `handovers` | public | Date and plate number when the driver gets the EV |
| `payments` | public | Loan repayments the bank enters |
| `trade_in_checks` | public | The maker's check of an old vehicle |

```mermaid
erDiagram
    drivers ||--o{ applications : "applies"
    income_reports ||--o{ applications : "shared in"
    applications ||--o{ consents : "driver agrees"
    drivers ||--o{ driver_documents : "uploads"
    applications ||--o| handovers : "EV given"
    drivers ||--o{ income_reports : "earnings"
    applications ||--o{ payments : "repaid by"
    applications ||--o| trade_in_checks : "old vehicle"
    drivers {
        uuid id PK
        uuid user_id UK
        text grab_driver_id UK
        text full_name
        text phone UK
        vehicle_type vehicle_type
        text province
        uuid created_by
        boolean is_test
        timestamptz created_at
        timestamptz updated_at
    }
    driver_documents {
        uuid id PK
        uuid driver_id FK
        document_type doc_type "national_id, driver_licence"
        text storage_path UK
        uuid uploaded_by
        timestamptz uploaded_at
    }
    income_reports {
        uuid id PK
        uuid driver_id FK
        int months_on_grab
        int trips_per_month
        numeric avg_monthly_earnings_usd
        numeric rating
        income_source source "mock, grab_api"
        date period_end
        timestamptz created_at
        jsonb monthly_earnings
    }
    applications {
        uuid id PK
        uuid driver_id FK
        uuid loan_product_id FK "loan plan only"
        uuid ev_model_id FK
        uuid income_report_id FK
        numeric loan_amount_usd
        int term_months
        numeric daily_payment_usd
        application_status status "see the list of statuses"
        numeric offered_rate_pct
        date payout_date
        text decision_note
        boolean is_test
        uuid created_by
        timestamptz created_at
        timestamptz sent_at
        timestamptz decided_at
        timestamptz updated_at
        text plan "loan, rent, rtb, trade_in"
        numeric rent_per_day_usd
        int rent_days
        uuid maker_offer_id FK
        int rtb_months
    }
    consents {
        uuid id PK
        uuid application_id FK
        text consent_text
        text given_via "driver_app, staff_tablet"
        timestamptz given_at
        timestamptz revoked_at
    }
    handovers {
        uuid id PK
        uuid application_id FK, UK
        date handover_date
        text plate_number
        uuid recorded_by
        timestamptz created_at
    }
    payments {
        bigint id PK
        uuid application_id FK
        date paid_on
        numeric amount_usd
        text source
        timestamptz created_at
        text reference
        text recorded_by
        timestamptz removed_at "set when the bank removes it"
        text removed_by
    }
    trade_in_checks {
        uuid id PK
        uuid application_id FK, UK
        text old_vehicle
        numeric value_usd
        text result "accepted, rejected"
        text note
        timestamptz checked_at
    }
```

## Sign-in and driver checks

Everyone signs in through `accounts`: drivers, partners and Grab staff.

| Table | Schema | What it keeps |
| --- | --- | --- |
| `accounts` | hosting | Every sign-in |
| `sessions` | hosting | Who is signed in now |
| `driver_profiles` | hosting | The driver's details and Grab check status |
| `grab_driver_records` | hosting | Stands in for Grab's own driver data |
| `referral_codes` | hosting | Codes for registering |

```mermaid
erDiagram
    accounts ||--o| driver_profiles : "driver details"
    accounts ||--o{ sessions : "signed in"
    grab_driver_records |o..o| accounts : "phone"
    accounts {
        uuid id PK
        text role "driver, partner, grab"
        text login UK "phone for drivers, email for others"
        text name
        text password_hash
        text partner_id "portal id, partners only"
        timestamptz disabled_at
        timestamptz last_sign_in
        timestamptz created_at
    }
    sessions {
        text token_hash PK
        uuid account_id FK
        timestamptz expires_at
    }
    driver_profiles {
        uuid account_id PK, FK
        text grab_driver_id UK
        text area
        text vehicle
        text status "new, pending, verified, sent_back"
        text note
        int months_on_grab
        int trips_per_month
        numeric rating
        jsonb monthly_earnings
        text checked_by
        timestamptz checked_at
        timestamptz created_at
        boolean is_practice
        text referral_code
    }
    grab_driver_records {
        text phone PK
        text grab_driver_id UK
        int months_on_grab
        int trips_per_month
        numeric rating
        jsonb monthly_earnings
        boolean is_practice "true when made up"
        timestamptz created_at
    }
    referral_codes {
        text code PK
        text note
        int max_uses
        int uses
        timestamptz created_at
    }
```

## Updates and history

When a request changes, a database trigger adds an `events` row, and it is sent to the partner's webhook.

| Table | Schema | What it keeps |
| --- | --- | --- |
| `events` | public | News for a partner about a request |
| `webhooks` | public | Where a partner wants news sent |
| `webhook_deliveries` | public | Each try to send it |
| `audit_log` | public | Who changed what |
| `portal_state` | hosting | The partner list the portal edits, in one row |

```mermaid
erDiagram
    webhooks ||--o{ webhook_deliveries : "tries"
    events ||--o{ webhook_deliveries : "sent as"
    events {
        bigint id PK
        uuid partner_id FK
        text type
        uuid application_id FK
        boolean is_test
        timestamptz created_at
    }
    webhooks {
        uuid id PK
        uuid partner_id FK
        text url
        text secret
        boolean is_test
        timestamptz created_at
        timestamptz revoked_at
    }
    webhook_deliveries {
        bigint id PK
        uuid webhook_id FK
        bigint event_id FK
        text status "pending, succeeded, failed"
        int attempts
        timestamptz next_attempt_at
        int last_status_code
        text last_error
        timestamptz created_at
        timestamptz delivered_at
    }
    audit_log {
        bigint id PK
        timestamptz at
        uuid actor_user
        uuid actor_partner
        text via "portal, api, system"
        text action
        text table_name
        uuid row_id
        jsonb old_data
        jsonb new_data
    }
    portal_state {
        int id PK "always 1"
        int rev
        jsonb db
        timestamptz saved_at
    }
```

## Good to know

- **Request statuses:** `draft`, `sent_to_bank`, `sent_to_maker`, `bank_review`, `approved`, `ordered`, `preparing`, `ready`, `handed_over`, `rejected`, `cancelled`.
- **Loan or rental:** a loan must have `loan_product_id`, amount, term and daily payment. The other plans have no loan product, and must have a daily rent and number of days.
- **Dotted links:** `accounts.partner_id` with `PORTAL-` in front is `partners.licence_no`. `driver_profiles` and `drivers` share `grab_driver_id`. For a driver, `accounts.login` is the phone number in `grab_driver_records`.
- **Supabase users:** `profiles.user_id`, `drivers.user_id` and the `created_by`, `uploaded_by`, `recorded_by` (in `handovers`) and `approved_by` columns point to `auth.users`, which is left out of the diagrams.
- **Practice data:** rows with `is_test` are sandbox data. `grab_driver_records.is_practice` marks made-up driver numbers.
