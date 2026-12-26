# Backend

One Node server that runs everything: it shows the driver app and the portal, keeps the data in Postgres, and has the API for partners.

To just use it, follow the [main guide](GUIDE.md). This page is for changing it.

## Where things are

| Path | What is in it |
| --- | --- |
| `server/` | Sign-in, and the data for the driver app and the portal (`/api`) |
| `server/mail.mjs` | Sends the invite emails |
| `server/agent.mjs` | The driver's assistant: an AI agent that looks things up and gets a request ready. The driver sends it |
| `server/ai.mjs` | The connection to Gemini or Claude |
| `server/options.mjs` | What each loan and rental costs a driver |
| `server/payments.mjs` | The payments banks and EV makers add |
| `server/offer-files.mjs` | The images and PDFs on partners' offers, kept in the database |
| `api/` | The partner API (`/v1`), made with NestJS |
| `database/` | The tables. The server makes them at the first start, on plain Postgres and on Supabase |
| `database/ev_pathway_lock.sql` | Closes Supabase's public API for all our tables |
| `docs/` | API file for Postman (`openapi.json`) and a [picture of the database](docs/ERD.md) |
| `test/` | A test of the whole flow |

Partners who want to connect their own system should read [API.md](API.md).

## Who sees what

| Account | Sees | Cannot see |
| --- | --- | --- |
| Driver | Own requests and payments | Other drivers |
| Bank | Requests sent to it, with what the driver earns | Other banks' offers and requests |
| EV maker | Rent requests, and loans the bank approved | What the driver earns, for a loan |
| Grab staff | Everything | |

Grab staff cannot say yes or no for a bank or EV maker. A new partner works with test data until Grab lets them start.

## How sign-in works

After signing in, the browser keeps two cookies. Code in the page cannot read them.

| Cookie | Lasts | What it does |
| --- | --- | --- |
| JWT | 15 minutes | Says who is signed in |
| Refresh token | Driver 60 days, partner 7 days, Grab staff 1 day | Gets a new JWT when the old one ends |

- Passwords are saved only as a hash, so nobody can read them.
- After 8 wrong passwords, that account must wait 15 minutes.
- Run only one copy of the server. It remembers in memory who must sign in again, for example after a new password.

## Settings

With Docker, these go in `backend/.env`. Most have a value already, see `.env.example`.

| Name | Needed? | What it is |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Address of the Postgres database (16 or newer), for example [Supabase](GUIDE.md#use-supabase-for-the-database) |
| `GRAB_ADMIN_EMAIL`, `GRAB_ADMIN_PASSWORD` | At the first start | The first Grab staff account |
| `SECRET` | On Render and with Supabase | A long random text. It locks the partners' API keys and signs the JWT. Never change it |
| `SECRET_FILE` | No | Without `SECRET`, the server makes one and keeps it in this file |
| `PUBLIC_URL` | No | The address people open. It is used in invite emails. Render sets its own |
| `BREVO_API_KEY`, `MAIL_FROM` | No | For [invite emails](GUIDE.md#send-invites-by-email) |
| `GEMINI_API_KEY` | No | For the assistant in the driver app, with Google Gemini. On the free tier Google may use what is sent to improve its products: test drivers only |
| `GEMINI_MODEL` | No | Another Gemini model. Normally `gemini-3.8-flash` |
| `ANTHROPIC_API_KEY` | No | For the assistant with Claude, when there is no Gemini key. Without either, the assistant is off |
| `PORT` | No | Port of the site. Normally 8080 |
| `API_PORT` | No | Port of the partner API, inside only. Normally 3000 |

## Run it without Docker

You need Node 22 and Postgres 16. In PowerShell, in the project's top folder:

```powershell
npm ci --prefix frontend/partner-web-portal
npm ci --prefix frontend/driver-mobile-app
npm ci --prefix backend/api
npm run build --prefix frontend/partner-web-portal
npm run build --prefix frontend/driver-mobile-app
npm run build --prefix backend/api

$env:DATABASE_URL="postgres://USER:PASSWORD@localhost:5432/DATABASE"
$env:GRAB_ADMIN_EMAIL="you@example.com"
$env:GRAB_ADMIN_PASSWORD="8 characters or more"
$env:SECRET="a long random text"
node backend/server/server.mjs
```

Open http://localhost:8080.

## Test it

**Use an empty database, never the real one.** The tests add fake accounts and requests.

**The whole flow.** Start the server as above with an empty database. Then, in a second PowerShell window, with the same email and password:

```powershell
$env:BASE="http://localhost:8080"
$env:GRAB_ADMIN_EMAIL="you@example.com"
$env:GRAB_ADMIN_PASSWORD="8 characters or more"
node --test backend/test/server.test.mjs
```

To test the invite emails too, without sending real ones:

- Set these before you start the server: `BREVO_API_KEY` to `test`, `MAIL_FROM` to `grab@test.example`, `MAIL_URL` to `http://localhost:8099`.
- Set `MAIL_PORT` to `8099` before you run the test.

**The partner API.** Make a database named `evp_test`. The second line below **deletes everything** in it:

```powershell
$env:DATABASE_URL="postgres://postgres:postgres@localhost:5432/evp_test"
node backend/database/prepare.mjs --test
npm test --prefix backend/api
```

## When something goes wrong

| Message | What to do |
| --- | --- |
| `Set DATABASE_URL to a Postgres database.` | Set `DATABASE_URL` |
| `First start: set GRAB_ADMIN_EMAIL and GRAB_ADMIN_PASSWORD...` | Set both, then start again |
| `Emails are off: ...` | This is fine. Set `BREVO_API_KEY` and `MAIL_FROM` if you want emails |
| `Invite email not sent (401)` | The Brevo key is wrong, or Brevo blocks this server's IP address |
| Partners cannot see their old API keys | `SECRET` was changed. Put the old one back. If it is lost, new keys are made |
