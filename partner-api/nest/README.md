# Partner API, NestJS + TypeORM version

The partner API, built with NestJS, TypeORM and pg. Every call passes the 6 checks (key, hash,
partner approved, endpoint fits the partner type, 60 calls a minute, own rows only). It also has:

- **Renting through the EV maker**: rent requests go to the EV maker, who accepts or declines them.
  No bank is involved.
- **The steps in between**: the bank can start a review (`POST /v1/applications/{id}/review`), and the
  EV maker marks the EV ordered, preparing and ready (`POST /v1/applications/{id}/progress`).
  The bank hears each step of a loan as an event.

These need `../database/ev_pathway_rent_and_steps.sql` on top of the schema.

## Run it

```
npm install
DATABASE_URL=postgres://postgres:postgres@localhost:5432/evp_test npm run dev
```

Open http://localhost:3000/v1/docs for Swagger. The spec is at `/v1/openapi.json`.
The database needs `../database/ev_pathway_schema.sql` and then `../database/ev_pathway_rent_and_steps.sql`.

To try it with demo data, load the partner portal's demo drivers first:

```
npm run demo:seed
```

It adds ABA Bank, ONiON, BYD and 26 drivers at the same steps as in the portal, and prints the two
demo test keys.

| Setting | Default | What it does |
| --- | --- | --- |
| `DATABASE_URL` | local `evp_test` | Postgres to use. On Supabase, use the pooler URL. |
| `PORT` | 3000 | Port to listen on. |
| `RATE_LIMIT_PER_MINUTE` | 60 | Calls a partner may make each minute. |
| `INLINE_WEBHOOKS` | true | Send due webhooks right after each call that changes data. |
| `PORTAL_URL` | off | The Grab website's `/api/db`. Links the driver app to this API (see below). |
| `PORTAL_SYNC_SECONDS` | 5 | How often the link checks the Grab website. |
| `WEBHOOK_CRON` | true | Send due webhooks and retries every minute. |

## Test it

```
../database/reset_test_db.sh
npm test
```

15 tests: key checks, partner type rules, catalog, sandbox, decision, handover, events, webhook
signing and retries, audit log, rate limit, the rent flow and the in-between steps.

## Where things are

MVC inside NestJS modules. Each feature has its own folder under `modules/`:

| Layer | File | Does |
| --- | --- | --- |
| **M**odel | `models/*.model.ts` | The database tables, as TypeORM classes |
| **V**iew | `*.view.ts` | How a result is shown as JSON (applications; the others return rows as they are) |
| **C**ontroller | `*.controller.ts` | HTTP only: reads the request and calls the service |
| DTO | `*.dto.ts` | The fields a request may send, checked with class-validator |
| Service | `*.service.ts` | The logic and the database work. No HTTP |
| Module | `*.module.ts` | Puts the controller and service together |

```
src/
├── main.ts                     starts the app, Swagger at /v1/docs
├── app.module.ts               lists the modules
├── models/                     M: partner, catalog, application, event models
├── database/database.module.ts Postgres connection (TypeORM + pg)
├── common/
│   ├── api-key.guard.ts        checks 1 to 5 before every route
│   ├── current-partner.ts      @CurrentPartner() and @OnlyFor("bank")
│   ├── validation.pipe.ts      turns DTO errors into 422 answers
│   ├── audit.middleware.ts     one audit_log row per call
│   ├── errors.filter.ts        every error as { "error": { code, message } }
│   ├── transaction.ts          inTransaction(): save all changes or none
│   ├── api-error.ts · id.pipe.ts
└── modules/
    ├── applications/           controller · dto · service · view · module
    ├── catalog/                loan products and EV models
    ├── events/                 GET /v1/events
    ├── webhooks/               register webhooks, plus webhook-sender.ts (signing, retries)
    ├── me/                     GET /v1/me
    ├── sandbox/                POST /v1/sandbox/reset
    └── portal-bridge/          links the driver app to this API (PORTAL_URL)
```

To add a feature: make `modules/<name>/` with a controller, a DTO, a service and a module, then add the module to `app.module.ts`.

`scripts/demo-seed.mjs` loads the partner portal's demo drivers from `scripts/demo-drivers.json`.
