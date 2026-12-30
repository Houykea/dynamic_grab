# EV Pathway partner API

For banks and EV makers who connect their own dashboards to EV Pathway.

Base URL: the address of the site, for example `http://localhost:8090`.

Interactive page: `/v1/docs` on the same address. Spec for Postman: [`docs/openapi.json`](docs/openapi.json).

## Start here

1. Get a test key (`evp_test_...`) from the partner portal after Grab approves you.
2. Call `POST /v1/sandbox/reset` to get 3 fake applications where it is your turn.
3. Call `GET /v1/events`, or add a webhook, to see what changed. Then act on each application.
4. When your flow works, Grab turns on live access and you create a live key (`evp_live_...`).

## Rules

- Send `Authorization: Bearer <key>` on every call.
- A test key sees only sandbox data. A live key sees only real data.
- A bank sees an application only after the driver consents.
- An EV maker sees an application only after the bank approves it.
- A record you may not see returns `404`, never `403`.
- 60 calls a minute per partner.

## All endpoints

| | Endpoint | Who | What it does |
|---|---|---|---|
| **GET** | [`/v1/me`](#get-v1me) | 🏦 🛵 Both | Your company, keys and webhooks |
| **GET** | [`/v1/loan-products`](#get-v1loan-products) | 🏦 🛵 Both | List loan products (a bank: its own; an EV maker: all active ones) |
| **POST** | [`/v1/loan-products`](#post-v1loan-products) | 🏦 Bank | Add a loan product |
| **PATCH** | [`/v1/loan-products/{id}`](#patch-v1loan-productsid) | 🏦 Bank | Change your loan product |
| **GET** | [`/v1/ev-models`](#get-v1ev-models) | 🏦 🛵 Both | List EV models (an EV maker: its own; a bank: all active ones) |
| **POST** | [`/v1/ev-models`](#post-v1ev-models) | 🛵 EV maker | Add an EV model |
| **PATCH** | [`/v1/ev-models/{id}`](#patch-v1ev-modelsid) | 🛵 EV maker | Change price, stock or rent of your model |
| **GET** | [`/v1/applications`](#get-v1applications) | 🏦 🛵 Both | List applications you may see |
| **GET** | [`/v1/applications/{id}`](#get-v1applicationsid) | 🏦 🛵 Both | One application |
| **GET** | [`/v1/applications/{id}/income-report`](#get-v1applicationsidincome-report) | 🏦 🛵 Both | The Grab income report the driver agreed to share (bank for a loan, EV maker for a rental) |
| **POST** | [`/v1/applications/{id}/review`](#post-v1applicationsidreview) | 🏦 Bank | Start the review (for example while calling the driver) |
| **POST** | [`/v1/applications/{id}/decision`](#post-v1applicationsiddecision) | 🏦 🛵 Both | Approve or reject (bank for a loan, EV maker for a rental) |
| **POST** | [`/v1/applications/{id}/progress`](#post-v1applicationsidprogress) | 🛵 EV maker | The next step in getting the EV ready |
| **POST** | [`/v1/applications/{id}/cancel`](#post-v1applicationsidcancel) | 🛵 EV maker | Stop an approved request |
| **POST** | [`/v1/applications/{id}/signed`](#post-v1applicationsidsigned) | 🏦 Bank | Record that the driver signed the loan |
| **POST** | [`/v1/applications/{id}/handover`](#post-v1applicationsidhandover) | 🛵 EV maker | Record that the driver got the EV |
| **POST** | [`/v1/applications/{id}/end`](#post-v1applicationsidend) | 🛵 EV maker | Record that a rented EV was returned |
| **GET** | [`/v1/events`](#get-v1events) | 🏦 🛵 Both | Everything that changed for you, oldest first (polling) |
| **GET** | [`/v1/webhooks`](#get-v1webhooks) | 🏦 🛵 Both | Your webhook for this key's mode (test or live) |
| **POST** | [`/v1/webhooks`](#post-v1webhooks) | 🏦 🛵 Both | Add your webhook URL. The signing secret is returned once. |
| **DELETE** | [`/v1/webhooks/{id}`](#delete-v1webhooksid) | 🏦 🛵 Both | Remove your webhook |
| **GET** | [`/v1/webhook-deliveries`](#get-v1webhook-deliveries) | 🏦 🛵 Both | Last 50 tries to reach your webhook |
| **POST** | [`/v1/sandbox/reset`](#post-v1sandboxreset) | 🏦 🛵 Both, test key | Fresh fake applications where it is your turn |

---

## Account

### GET /v1/me

**Your company, keys and webhooks**  
Who: 🏦 🛵 Both

Success: `200` Your account

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `429` more than 60 calls a minute

---

## Catalog

### GET /v1/loan-products

**List loan products (a bank: its own; an EV maker: all active ones)**  
Who: 🏦 🛵 Both

Success: `200` Loan products

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `429` more than 60 calls a minute

### POST /v1/loan-products

**Add a loan product**  
Who: 🏦 Bank

Body (JSON):

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes | Up to 120 letters |
| `rate_min_pct` | number | yes | Lowest interest, % a year |
| `rate_max_pct` | number | yes | Highest interest, % a year |
| `term_months` | list of integer | yes | Months the driver can choose, 1 to 120 |
| `max_amount_usd` | number | yes | Biggest loan |
| `min_amount_usd` | number or null |  | Smallest loan |
| `down_payment_pct` | number |  | Paid by the driver first, % of the price, 0 to 90. Default 10 |
| `fee_pct` | number or null |  | One-time fee, % of the loan, 0 to 20 |
| `fee_min_usd` | number or null |  | The fee is never less than this |
| `rate_from` | boolean |  | true if a driver can get a higher rate than shown |
| `max_share_pct` | number |  | Most of the driver's earnings a repayment may take, 1 to 100. Default 35 |
| `min_months_on_grab` | integer |  | Default 0 |
| `min_monthly_earnings_usd` | number |  | Default 0 |
| `min_rating` | number |  | 0 to 5. Default 4.5 |
| `tenor_rules` | list of object |  | Months by monthly earnings, up to 6, for example [{"from": 480, "months": [24, 36]}] |
| `vehicle_types` | list of `moto`, `tuktuk`, `car` |  | Default all three |
| `documents_needed` | list of string |  | national_id, family_book, driver_licence, selfie, income, bank_statement, guarantor, insurance, collateral, or your own words |
| `answer_days` | integer or null |  | Days you need to answer, 1 to 60. null if you do not say |
| `notes` | list of string |  | Up to 10 short lines the driver reads |
| `source_url` | string or null |  | Your web page about this loan, starting with http |
| `is_active` | boolean |  | false hides it from drivers |

Success: `201` Created

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `422` a field is missing or wrong, `429` more than 60 calls a minute

### PATCH /v1/loan-products/{id}

**Change your loan product**  
Who: 🏦 Bank

| Parameter | In | Type | Notes |
|---|---|---|---|
| `id` | path | string |  |

Body (JSON):

Send only the fields you change.

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string |  | Up to 120 letters |
| `rate_min_pct` | number |  | Lowest interest, % a year |
| `rate_max_pct` | number |  | Highest interest, % a year |
| `term_months` | list of integer |  | Months the driver can choose, 1 to 120 |
| `max_amount_usd` | number |  | Biggest loan |
| `min_amount_usd` | number or null |  | Smallest loan |
| `down_payment_pct` | number |  | Paid by the driver first, % of the price, 0 to 90. Default 10 |
| `fee_pct` | number or null |  | One-time fee, % of the loan, 0 to 20 |
| `fee_min_usd` | number or null |  | The fee is never less than this |
| `rate_from` | boolean |  | true if a driver can get a higher rate than shown |
| `max_share_pct` | number |  | Most of the driver's earnings a repayment may take, 1 to 100. Default 35 |
| `min_months_on_grab` | integer |  | Default 0 |
| `min_monthly_earnings_usd` | number |  | Default 0 |
| `min_rating` | number |  | 0 to 5. Default 4.5 |
| `tenor_rules` | list of object |  | Months by monthly earnings, up to 6, for example [{"from": 480, "months": [24, 36]}] |
| `vehicle_types` | list of `moto`, `tuktuk`, `car` |  | Default all three |
| `documents_needed` | list of string |  | national_id, family_book, driver_licence, selfie, income, bank_statement, guarantor, insurance, collateral, or your own words |
| `answer_days` | integer or null |  | Days you need to answer, 1 to 60. null if you do not say |
| `notes` | list of string |  | Up to 10 short lines the driver reads |
| `source_url` | string or null |  | Your web page about this loan, starting with http |
| `is_active` | boolean |  | false hides it from drivers |

Success: `200` Updated

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `404` not yours or not found, `422` a field is wrong, `429` more than 60 calls a minute

### GET /v1/ev-models

**List EV models (an EV maker: its own; a bank: all active ones)**  
Who: 🏦 🛵 Both

Success: `200` EV models

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `429` more than 60 calls a minute

### POST /v1/ev-models

**Add an EV model**  
Who: 🛵 EV maker

Body (JSON):

| Field | Type | Required | Notes |
|---|---|---|---|
| `model_name` | string | yes | Up to 120 letters |
| `vehicle_type` | `moto` or `tuktuk` or `car` | yes |  |
| `price_usd` | number | yes | At least 1 |
| `stock` | integer |  | How many you have. Drivers see it only above 0 |
| `rent_per_day_usd` | number or null |  | null: not for rent |
| `rtb_per_day_usd` | number or null |  | Rent to buy, per day. Send with rtb_months |
| `rtb_months` | integer or null |  | The driver owns the EV after this many months, 1 to 120 |
| `trial_days` | integer |  | Free trial |
| `deposit_usd` | number |  | Deposit for renting |
| `range_km` | integer or null |  |  |
| `battery_kwh` | number or null |  |  |
| `battery_warranty_months` | integer or null |  |  |
| `is_active` | boolean |  | false hides it from drivers |

Success: `201` Created

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `422` a field is missing or wrong, `429` more than 60 calls a minute

### PATCH /v1/ev-models/{id}

**Change price, stock or rent of your model**  
Who: 🛵 EV maker

| Parameter | In | Type | Notes |
|---|---|---|---|
| `id` | path | string |  |

Body (JSON):

Send only the fields you change.

| Field | Type | Required | Notes |
|---|---|---|---|
| `model_name` | string |  | Up to 120 letters |
| `vehicle_type` | `moto` or `tuktuk` or `car` |  |  |
| `price_usd` | number |  | At least 1 |
| `stock` | integer |  | How many you have. Drivers see it only above 0 |
| `rent_per_day_usd` | number or null |  | null: not for rent |
| `rtb_per_day_usd` | number or null |  | Rent to buy, per day. Send with rtb_months |
| `rtb_months` | integer or null |  | The driver owns the EV after this many months, 1 to 120 |
| `trial_days` | integer |  | Free trial |
| `deposit_usd` | number |  | Deposit for renting |
| `range_km` | integer or null |  |  |
| `battery_kwh` | number or null |  |  |
| `battery_warranty_months` | integer or null |  |  |
| `is_active` | boolean |  | false hides it from drivers |

Success: `200` Updated

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `404` not yours or not found, `422` a field is wrong, `429` more than 60 calls a minute

---

## Applications

### GET /v1/applications

**List applications you may see**  
Who: 🏦 🛵 Both

| Parameter | In | Type | Notes |
|---|---|---|---|
| `status` | query | `sent_to_bank` or `sent_to_maker` or `bank_review` or `approved` or `ordered` or `preparing` or `ready` or `rejected` or `handed_over` or `cancelled` |  |
| `plan` | query | `loan` or `rent` |  |
| `limit` | query | integer |  |
| `offset` | query | integer |  |

Success: `200` Applications, newest change first

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `429` more than 60 calls a minute

### GET /v1/applications/{id}

**One application**  
Who: 🏦 🛵 Both

| Parameter | In | Type | Notes |
|---|---|---|---|
| `id` | path | string |  |

Success: `200` The application

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `404` not visible to you, `429` more than 60 calls a minute

### GET /v1/applications/{id}/income-report

**The Grab income report the driver agreed to share (bank for a loan, EV maker for a rental)**  
Who: 🏦 🛵 Both

| Parameter | In | Type | Notes |
|---|---|---|---|
| `id` | path | string |  |

Success: `200` Income report. `practice` is `true` when the numbers are made up, not the driver's real Grab record

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `404` not visible to you, `429` more than 60 calls a minute

### POST /v1/applications/{id}/review

**Start the review (for example while calling the driver)**  
Who: 🏦 Bank

| Parameter | In | Type | Notes |
|---|---|---|---|
| `id` | path | string |  |

Success: `200` Review started.

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `404` not visible to you, `409` not in sent_to_bank, `429` more than 60 calls a minute

### POST /v1/applications/{id}/decision

**Approve or reject (bank for a loan, EV maker for a rental)**  
Who: 🏦 🛵 Both

| Parameter | In | Type | Notes |
|---|---|---|---|
| `id` | path | string |  |

Body (JSON):

| Field | Type | Required | Notes |
|---|---|---|---|
| `decision` | `approved` or `rejected` | yes |  |
| `offered_rate_pct` | number |  | Bank, required to approve. Must be inside the product's rate range. |
| `payout_date` | date (YYYY-MM-DD) |  | Bank, required to approve. |
| `note` | string |  |  |

Success: `200` Decision saved. For an approved loan the EV maker gets application.approved.

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `404` not visible to you, `409` not waiting for a decision (for example, already decided), `422` rate outside the product range, or a field is missing, `429` more than 60 calls a minute

### POST /v1/applications/{id}/progress

**The next step in getting the EV ready**  
Who: 🛵 EV maker

| Parameter | In | Type | Notes |
|---|---|---|---|
| `id` | path | string |  |

Body (JSON):

| Field | Type | Required | Notes |
|---|---|---|---|
| `step` | `ordered` or `preparing` or `ready` | yes | The next step. approved goes to ordered, ordered to preparing, preparing to ready. |

Success: `200` Step saved.

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `404` not visible to you, `409` not the next step, or not decided yet, `422` rate outside the product range, or a field is missing, `429` more than 60 calls a minute

### POST /v1/applications/{id}/cancel

**Stop an approved request**  
Who: 🛵 EV maker

| Parameter | In | Type | Notes |
|---|---|---|---|
| `id` | path | string |  |

Body (JSON):

| Field | Type | Required | Notes |
|---|---|---|---|
| `note` | string | yes | Why, up to 1000 characters |

Success: `200` Request cancelled. For a loan the bank gets application.cancelled. The driver can send a new request.

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `404` not visible to you, `409` not approved yet, or already handed over, `422` a field is wrong, `429` more than 60 calls a minute

### POST /v1/applications/{id}/signed

**Record that the driver signed the loan**  
Who: 🏦 Bank

| Parameter | In | Type | Notes |
|---|---|---|---|
| `id` | path | string |  |

Body (JSON):

| Field | Type | Required | Notes |
|---|---|---|---|
| `signed_on` | date (YYYY-MM-DD) | yes | Between your approval and today |

Success: `200` Saved. The EV maker can hand over only after this. Sandbox applications do not need it.

Errors: `404` not visible to you, `409` not an approved loan, already signed, or a wrong date, `422` a field is wrong

### POST /v1/applications/{id}/handover

**Record that the driver got the EV**  
Who: 🛵 EV maker

| Parameter | In | Type | Notes |
|---|---|---|---|
| `id` | path | string |  |

Body (JSON):

| Field | Type | Required | Notes |
|---|---|---|---|
| `handover_date` | date (YYYY-MM-DD) | yes |  |
| `plate_number` | string |  |  |

Success: `201` Handover saved. For a loan the bank gets application.handed_over.

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `404` not visible to you, `409` not decided yet, or already handed over, `422` a field is wrong, `429` more than 60 calls a minute

### POST /v1/applications/{id}/end

**Record that a rented EV was returned**  
Who: 🛵 EV maker

| Parameter | In | Type | Notes |
|---|---|---|---|
| `id` | path | string |  |

Body (JSON):

| Field | Type | Required | Notes |
|---|---|---|---|
| `ended_on` | date (YYYY-MM-DD) | yes | Between the handover and today |

Success: `200` Return saved. Rent stops on that day and the EV is back in stock.

Errors: `404` not visible to you, `409` not a handed over rental, already returned, or a wrong date, `422` a field is wrong

---

## Events and webhooks

### GET /v1/events

**Everything that changed for you, oldest first (polling)**  
Who: 🏦 🛵 Both

| Parameter | In | Type | Notes |
|---|---|---|---|
| `after` | query | integer | Last event id you processed |
| `limit` | query | integer |  |

Success: `200` Events. Pass next_after as after next time.

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `429` more than 60 calls a minute

### GET /v1/webhooks

**Your webhook for this key's mode (test or live)**  
Who: 🏦 🛵 Both

Success: `200` Webhooks

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `429` more than 60 calls a minute

### POST /v1/webhooks

**Add your webhook URL. The signing secret is returned once.**  
Who: 🏦 🛵 Both

Body (JSON):

| Field | Type | Required | Notes |
|---|---|---|---|
| `url` | string | yes |  |

Success: `201` Created, with secret

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `409` you already have one for this mode, `422` url must be public https, `429` more than 60 calls a minute

### DELETE /v1/webhooks/{id}

**Remove your webhook**  
Who: 🏦 🛵 Both

| Parameter | In | Type | Notes |
|---|---|---|---|
| `id` | path | string |  |

Success: `200` Deleted

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `404` not found, `429` more than 60 calls a minute

### GET /v1/webhook-deliveries

**Last 50 tries to reach your webhook**  
Who: 🏦 🛵 Both

| Parameter | In | Type | Notes |
|---|---|---|---|
| `status` | query | `pending` or `succeeded` or `failed` |  |

Success: `200` Deliveries

Errors: `401` wrong, missing or revoked key, `403` partner suspended, live not enabled, or wrong partner type, `429` more than 60 calls a minute

---

## Sandbox

### POST /v1/sandbox/reset

**Fresh fake applications where it is your turn**  
Who: 🏦 🛵 Both, test key

Success: `200` Sandbox ready

Errors: `401` wrong, missing or revoked key, `403` live key used, `409` add a product or model first, `429` more than 60 calls a minute

---

## Webhooks

We POST this to your URL when something changes:

```json
{ "id": 42, "type": "application.approved", "application_id": "...", "is_test": true, "created_at": "..." }
```

Event types: `application.sent_to_bank`, `application.sent_to_maker`, `application.approved`, `application.ordered`, `application.preparing`, `application.ready`, `application.handed_over`, `application.cancelled`, `application.consent_revoked`.

Check the header `X-EVP-Signature: t=<unix>,v1=<hex>`.
`hex` is HMAC-SHA256 of `<t>.<raw body>` with your webhook secret.

Reply with any `2xx` within 10 seconds. We retry after 1 minute, 10 minutes and 1 hour.
If you miss any, `GET /v1/events?after=<last id>` returns them in order.

## Errors

Every error looks like this:

```json
{ "error": { "code": "not_found", "message": "No such record for this API key." } }
```
