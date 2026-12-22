# Backend

One Node process serves the driver app, the portal and the partner API. All data is in Postgres.

| Folder | What it is |
| --- | --- |
| `server/` | Accounts and sign-in, the driver app's and portal's data (`/api`), and the built pages |
| `api/` | Partner API (NestJS, TypeORM) that banks and EV makers call with their key (`/v1`) |
| `database/` | The tables and access rules. `prepare.mjs` creates them at the first start |
| `docs/` | API spec (`openapi.json`) and database diagram ([ERD.md](docs/ERD.md)) |
| `test/` | Tests of the whole flow against a running server |

The API for partners is described in [API.md](API.md) and at `/v1/docs`.

## Who sees what

- **Drivers** sign in with their phone number and see only their own requests.
- **Banks** see a request after the driver agrees to share the income report.
- **EV makers** see rent requests for their EVs, and loans after the bank approves them, without the driver's earnings.
- **Grab staff** see everything, check drivers and open accounts. They cannot decide for a bank or EV maker.
- A new partner practises with test data until Grab sets it live.

Passwords are stored as scrypt hashes. Eight wrong passwords block a login for 15 minutes.

## Sign-in

Signing in sets two HttpOnly cookies:

- **JWT**, 15 minutes: who is signed in. It is checked without the database.
- **Refresh token**, 60 days for drivers, 7 for partners, 1 for Grab staff: gets the next JWT. Only its hash is in `hosting.sessions`.

A new password, a reset or a switched-off account counts at once. The server remembers this in memory, so run one copy of it.

## Settings

| Variable | Default | What it does |
| --- | --- | --- |
| `DATABASE_URL` | required | Postgres 16 |
| `GRAB_ADMIN_EMAIL`, `GRAB_ADMIN_PASSWORD` | required at the first start | The first Grab staff account |
| `PORT` | 8080 | Port of the site |
| `API_PORT` | 3000 | Port of the partner API inside the machine |
| `PUBLIC_URL` | on Render its own address, else `http://localhost:PORT` | The address people open. With `https://`, sign-in cookies need HTTPS |
| `SECRET_FILE` | `backend/.data/secret` | Key that unlocks the partners' API keys and signs the JWTs. Keep it with your backups |
| `SECRET` | none | The same key as text, for a host without a disk. Used instead of `SECRET_FILE`. Never change it |

## Run without Docker

Needs Node 22 and Postgres 16. From the project's main folder:

    (cd partner && npm ci && npm run build)
    (cd mobile && npm ci && npm run build)
    (cd backend/api && npm ci && npm run build)
    DATABASE_URL=postgres://... GRAB_ADMIN_EMAIL=... GRAB_ADMIN_PASSWORD=... node backend/server/server.mjs

## Test

The flow test adds test accounts and requests, so use an empty database, never the real one:

    BASE=http://localhost:8080 GRAB_ADMIN_EMAIL=... GRAB_ADMIN_PASSWORD=... node --test backend/test/server.test.mjs

The partner API has its own tests. The first line empties the `evp_test` database:

    export DATABASE_URL=postgres://postgres:postgres@localhost:5432/evp_test
    node backend/database/prepare.mjs --test
    cd backend/api && npm test
