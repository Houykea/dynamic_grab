# EV Pathway partner API

A Grab driver wants an electric vehicle. A **bank** gives the loan, and an **EV maker** hands over the vehicle.
This API connects them: each partner keeps its own dashboard, and uses the API to read applications and send back its answers.

```mermaid
flowchart LR
    D[Driver applies in the Grab app] --> API[(Partner API)]
    API <--> B[Bank dashboard]
    API <--> E[EV maker dashboard]
```

## Start it in 3 steps

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/), open and running. Run these in this folder (`partner-api`).

**1. Start the API and its database**

```sh
docker compose up -d --build
```

**2. Add the demo data** (first time only)

```sh
docker compose exec api npm run demo:seed
```

This adds 26 demo applications and prints two test keys: one for ABA Bank, one for ONiON (an EV maker).
Running it again resets the demo data.

**3. Open it**

| What | Link |
| --- | --- |
| 📘 API docs | http://localhost:3000/v1/docs |

To stop: `docker compose down`. Your data is kept. `docker compose down -v` also **deletes the database**.

## Try your first call

1. On the docs page, click **Authorize** and paste a test key from step 2.
2. Open `GET /v1/applications`, click **Try it out**, then **Execute**.

You get the applications that partner is allowed to see. Try the other key and the list changes.

Outside the docs page, send the key as a header on every call:

```
Authorization: Bearer evp_test_...
```

## How an application moves

| Step | Loan | Rent / rent to buy (`rtb`) | Status after |
| --- | --- | --- | --- |
| 1. Driver applies | Goes to the bank | Goes to the EV maker | `sent_to_bank` or `sent_to_maker` |
| 2. Review (optional) | Bank | No review | `bank_review` |
| 3. Yes or no | Bank | EV maker | Loan: `approved`. Rent: `ordered`. No: `rejected` |
| 4. Get the EV ready | EV maker | EV maker | `ordered`, `preparing`, `ready` |
| 5. Hand it over | EV maker | EV maker | `handed_over` |

## Linked to the driver app

The driver app and the Grab website share their data. With `PORTAL_URL` set (Docker sets it), this API checks the Grab website every 5 seconds:

| In the driver app | Here |
| --- | --- |
| Driver asks a bank for a loan | A new `loan` application for that bank |
| Driver asks a maker for rent or rent to buy | A new `rent` or `rtb` application for that maker |
| Shows the answer and each step | When a partner decides, prepares or hands over |

Start the Grab website first (`npm run dev` in the project root, port 5180), then this API.

## What each partner can do

| I want to | Call | Bank | EV maker |
| --- | --- | :---: | :---: |
| See my account | `GET /v1/me` | ✅ | ✅ |
| See applications | `GET /v1/applications` | ✅ | ✅ |
| See a driver's income report | `GET /v1/applications/{id}/income-report` | ✅ | Rent only |
| Start a review | `POST /v1/applications/{id}/review` | ✅ | |
| Say yes or no | `POST /v1/applications/{id}/decision` | Loans | Rent |
| Update progress on the EV | `POST /v1/applications/{id}/progress` | | ✅ |
| Record the handover | `POST /v1/applications/{id}/handover` | | ✅ |
| Manage loan products | `/v1/loan-products` | ✅ | Read only |
| Manage EV models | `/v1/ev-models` | Read only | ✅ |
| See what changed | `GET /v1/events` | ✅ | ✅ |
| Get told when something changes | `/v1/webhooks` | ✅ | ✅ |
| Reset my test data | `POST /v1/sandbox/reset` | ✅ | ✅ |

Every field and example is in [API.md](API.md).

## Rules to know

- **Test and live are separate.** `evp_test_` keys see only test data. `evp_live_` keys see only real data.
- **Partners see only their own applications.** A bank sees one after the driver agrees to share. An EV maker sees a loan only after the bank approves it. Anything else returns `404`.
- **60 calls a minute** for each partner.
- **Every call is recorded** in the `audit_log` table.

## If something goes wrong

| Problem | Fix |
| --- | --- |
| `failed to connect to the docker API` | Docker Desktop is not running. Open it, wait a moment, try again. |
| Port 3000 is already in use | Stop the other program, or change `"3000:3000"` to `"3001:3000"` in `docker-compose.yml` and open port 3001. |
| `401` | The key is missing or wrong. Check the `Authorization` header. |
| `403` | This type of partner can't use that call, or the partner is suspended or not live yet. |
| `429` | Too many calls. Wait a minute. |
| Anything else | Read the log: `docker compose logs api` |

## What is in this folder

| Folder or file | What it is |
| --- | --- |
| [`nest/`](nest/README.md) | The API code (NestJS, TypeORM, pg), its settings and tests |
| `database/` | SQL that creates the tables and access rules |
| `docs/` | The API docs as web pages, and `openapi.json` for Postman |
| [`API.md`](API.md) | The API docs as text |
| `Dockerfile`, `docker-compose.yml` | The Docker setup |
| `docs/ERD.md` | Database diagram (ERD) |

---

## For developers

<details>
<summary><b>Run the tests</b></summary>

Needs Node 22, the `psql` tool, and Postgres 16 on `localhost:5432` (user and password `postgres`).
The Docker database is on port 5433, so the tests don't use it.

```sh
./database/reset_test_db.sh
cd nest && npm install && npm test
```

The first command deletes and rebuilds a database called `evp_test`. Then 15 end-to-end tests run.

</details>

<details>
<summary><b>Create and revoke keys</b></summary>

Run these in the database, as Grab staff or the partner's portal user:

| To do this | Run |
| --- | --- |
| Create a test key | `select issue_api_key('<partner id>', true)` |
| Allow live keys (Grab staff only, after the go-live check) | `select enable_live_keys('<partner id>')` |
| Create a live key | `select issue_api_key('<partner id>', false)` |
| Revoke a key | `select revoke_api_key('<key id>')` |

The full key is shown once. Only its sha256 hash is stored.
A partner can have 2 active keys of each kind, so it can switch to a new key with no downtime.

</details>

<details>
<summary><b>Deploy</b></summary>

Set up a new database once:

```sh
psql "$DATABASE_URL" -f database/ev_pathway_schema.sql
psql "$DATABASE_URL" -f database/ev_pathway_rent_and_steps.sql
```

These files expect a Supabase database. Then run the API on any host that takes a Docker image:

```sh
docker build -t evp-partner-api .
docker run -p 3000:3000 -e DATABASE_URL=<Postgres URL> evp-partner-api
```

On Supabase, use the pooler URL. All settings are in [nest/README.md](nest/README.md).
The server sends webhooks and retries by itself, so no cron job is needed.

</details>

<details>
<summary><b>To do before real partners join</b></summary>

- Move webhook secrets to a secret store such as Supabase Vault. Today they are plain text in `webhooks.secret`, hidden from portal users.
- Build the partner portal screen for keys and webhooks. The access rules are ready.
- Confirm with the mentor that sharing the driver's phone is fine: the bank gets it after the driver agrees, the EV maker after approval.

</details>
