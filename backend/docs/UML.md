# GrabEV UML diagrams

How the system works today, taken from the code. Data tables are in [ERD.md](ERD.md).

## 1. Use cases

Mermaid has no use case shape, so people are boxes and use cases are rounded.

```mermaid
flowchart LR
  driver[Driver]
  bank[Bank]
  maker[EV maker]
  staff[Grab staff]

  subgraph GrabEV
    register([Register and sign in])
    check([Ask Grab to check the account])
    compare([Compare loans and rentals])
    apply([Send a request])
    cancel([Cancel before the answer])
    follow([Follow the request and payments])
    verify([Approve or send back a driver])
    invite([Invite a partner and let them start])
    offers([Manage loan products and EV models])
    decideLoan([Approve or reject a loan])
    decideRent([Approve or reject a rental])
    handover([Prepare and hand over the EV])
    pay([Record payments])
  end

  driver --- register
  driver --- check
  driver --- compare
  driver --- apply
  driver --- cancel
  driver --- follow
  staff --- verify
  staff --- invite
  bank --- offers
  bank --- decideLoan
  bank --- pay
  maker --- offers
  maker --- decideRent
  maker --- handover
  maker --- pay
```

## 2. Components

```mermaid
flowchart TB
  app["Driver app<br/>Expo, React Native"]
  portal["Partner portal and Grab staff pages<br/>React, Vite"]
  partnerSystem["Partner's own system<br/>optional"]

  subgraph server["One server (backend)"]
    web["Site server<br/>/api"]
    api["Partner API<br/>NestJS, /v1"]
    agent["AI agent"]
  end

  db[("Postgres")]
  ai["Gemini or Anthropic"]
  brevo["Brevo email"]

  app -->|"/api/driver"| web
  portal -->|"/api"| web
  web -->|"calls with the partner's key"| api
  partnerSystem -->|"/v1 with API key"| api
  api -->|webhooks| partnerSystem
  web --> db
  api --> db
  web --> agent
  agent --> ai
  web -->|invites| brevo
```

The server can run the AI agent, but the driver app does not call it yet: `ASSISTANT_DEMO` is `true`, so the chat gives ready-made answers.

## 3. Classes (domain model)

```mermaid
classDiagram
  direction LR
  class Driver {
    grab_driver_id
    full_name
    phone
    vehicle_type
    province
  }
  class IncomeReport {
    months_on_grab
    trips_per_month
    rating
    monthly_earnings
  }
  class Application {
    plan : loan, rent, rtb
    status
    loan_amount_usd
    term_months
    daily_payment_usd
    rent_per_day_usd
    offered_rate_pct
  }
  class Consent {
    consent_text
    given_at
  }
  class Partner {
    type : bank, ev_maker
    status
    live_enabled_at
  }
  class LoanProduct {
    rate_min_pct
    rate_max_pct
    term_months
    max_amount_usd
    down_payment_pct
  }
  class EvModel {
    model_name
    price_usd
    stock
    rent_per_day_usd
    rtb_per_day_usd
  }
  class Handover {
    handover_date
    plate_number
  }
  class Payment {
    paid_on
    amount_usd
    reference
  }

  Driver "1" --> "*" IncomeReport
  Driver "1" --> "*" Application
  Application "*" --> "1" IncomeReport
  Application "1" *-- "*" Consent
  Application "1" *-- "0..1" Handover
  Application "1" *-- "*" Payment
  Application "*" --> "1" EvModel
  Application "*" --> "0..1" LoanProduct : loan only
  Partner "1" --> "*" LoanProduct : bank
  Partner "1" --> "*" EvModel : EV maker
```

## 4. States of an application

```mermaid
stateDiagram-v2
  state "sent_to_bank" as bankNew
  state "bank_review" as bankReview
  state "sent_to_maker" as makerNew
  state "handed_over" as handed

  [*] --> draft
  draft --> bankNew : loan
  draft --> makerNew : rent or rent to buy

  bankNew --> bankReview : bank starts checking
  bankNew --> approved : bank approves
  bankReview --> approved : bank approves
  bankNew --> rejected
  bankReview --> rejected

  makerNew --> ordered : EV maker approves
  makerNew --> rejected : EV maker rejects

  bankNew --> cancelled : driver cancels
  bankReview --> cancelled : driver cancels
  makerNew --> cancelled : driver cancels

  approved --> ordered
  ordered --> preparing
  preparing --> ready
  approved --> handed
  ordered --> handed
  preparing --> handed
  ready --> handed

  rejected --> [*]
  cancelled --> [*]
  handed --> [*]
```

No state leads out of `approved`, `ordered`, `preparing` or `ready` except towards the handover, and nothing records an EV being returned.

## 5. Sequence: register and get checked

```mermaid
sequenceDiagram
  actor D as Driver
  participant A as Driver app
  participant S as Server
  participant DB as Postgres
  actor G as Grab staff

  D->>A: Name, phone, city
  A->>S: register/start
  S-->>A: SMS code (demo: sent back to the app)
  D->>A: Enter the code
  A->>S: register/finish
  S->>DB: Create account and profile
  D->>A: Ask Grab to check me
  A->>S: ask
  S->>DB: Status pending, make a practice record if none
  G->>S: Approve in the portal
  S->>DB: Copy the record, status verified
  A->>S: Look for news every 3 seconds
  S-->>A: Verified, with offers
```

## 6. Sequence: loan

```mermaid
sequenceDiagram
  actor D as Driver
  participant S as Server
  participant DB as Postgres
  participant API as Partner API
  actor B as Bank
  actor M as EV maker

  D->>S: apply (loan, EV, term, consent)
  S->>S: Check the bank's rules and open requests
  S->>DB: Income report, application, consent, status sent_to_bank
  B->>API: Read the application and income report
  opt Bank takes time
    B->>API: review
  end
  B->>API: decision (approve, rate, payout date)
  API->>DB: Status approved, final daily payment
  M->>API: progress (ordered, preparing, ready)
  M->>API: handover (date, plate)
  API->>DB: Status handed_over, stock minus 1
  loop Each payment received
    B->>S: Add payment in the portal
    S->>DB: Save payment
  end
  D->>S: See paid, left and late amounts
```

## 7. Sequence: rent and rent to buy

```mermaid
sequenceDiagram
  actor D as Driver
  participant S as Server
  participant DB as Postgres
  participant API as Partner API
  actor M as EV maker

  D->>S: apply (rent or rent to buy, EV, consent)
  S->>DB: Application, consent, status sent_to_maker
  M->>API: decision (approve or reject)
  API->>DB: Status ordered or rejected
  M->>API: progress (preparing, ready)
  M->>API: handover (date, plate)
  API->>DB: Status handed_over, stock minus 1
  loop Each payment received
    M->>S: Add payment in the portal
    S->>DB: Save payment
  end
  D->>S: See paid and late amounts
```

## 8. Deployment

On your PC, with `docker compose`:

```mermaid
flowchart TB
  browser["Browser on the PC"]
  phone["Phone with Expo Go<br/>development only"]

  subgraph pc["PC with Docker"]
    subgraph site["Container: site"]
      node["Node server<br/>driver app, portal, API<br/>port 8080"]
    end
    subgraph dbc["Container: db"]
      pg[("Postgres 16<br/>port 5432")]
    end
    secretVol[("Volume: secret")]
    dbVol[("Volume: db-data")]
  end

  browser -->|"localhost:8090"| node
  phone -->|"same Wi-Fi, port 8090"| node
  node --> pg
  node --- secretVol
  pg --- dbVol
```

The phone needs `SITE_BIND=0.0.0.0` and the PC's address in `PUBLIC_URL`.

Online, as [GUIDE.md](../GUIDE.md) describes it:

```mermaid
flowchart LR
  users["Drivers, partners, Grab staff"]
  dev["Developer PC"]
  hub["Docker Hub<br/>private image"]

  subgraph render["Render, Singapore"]
    web["Web service<br/>the same Docker image"]
  end
  subgraph supa["Supabase, Singapore"]
    pg[("Postgres")]
  end

  dev -->|"docker push"| hub
  hub -->|pulls| web
  users -->|HTTPS| web
  web -->|"DATABASE_URL"| pg
```

Online, `SECRET` must be set and never changed, because it unlocks the partners' API keys.
