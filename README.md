# Grab EV

Loans and rentals for Grab drivers in Cambodia who switch to an electric vehicle.

| Folder | What it is | Address |
| --- | --- | --- |
| `mobile/` | Driver app (Expo): sign up, compare loans and rentals, apply, follow the request | http://localhost:8090 |
| `partner/` | Portal (React) for Grab staff, banks and EV makers | http://localhost:8090/partner |
| `backend/` | Server, partner API (NestJS) and Postgres database | http://localhost:8090/v1/docs |

## Start

1. Copy `.env.example` to `.env` and set the email and password of the first Grab staff account.
2. Run `docker compose up -d --build`.

`docker compose down` stops it and keeps the data.

## Ports

```
Your PC                          Docker

browser    localhost:8090  --->  site  :8080   driver app, portal, API
                                  |
                                  v
TablePlus  localhost:5435  --->  db    :5432   Postgres
```

| On your PC | In Docker |
| --- | --- |
| 8090 | `site` 8080 |
| 5435 | `db` 5432 |

Both are set in `docker-compose.yml`.

`127.0.0.1:5435->5432` reads: port 5435 on your PC leads to port 5432 in the container. Only your PC can use it. A port without an arrow, such as `5432/tcp`, is open only inside Docker.

### See the data in TablePlus

1. Start with `docker compose up -d`.
2. Connect with host `127.0.0.1`, port `5435`, user `postgres`, password `postgres`, database `evp`, SSL off.

Accounts are in the schema `hosting`, applications in `public`.

When you host this on a server, remove the 5435 line so the database stays private.

## From sign-up to handover

1. A driver creates an account in the driver app.
2. Grab staff check the driver under **Driver accounts** in the portal and fill in the Grab record.
3. The driver picks a loan, rent or rent to buy, and agrees to share the income report.
4. The bank (loan) or EV maker (rent) approves or rejects it in the portal, or through the partner API.
5. The EV maker prepares the EV and records the handover. The driver sees each step in the app.

Grab staff open accounts for a bank or EV maker under **Portal accounts**, or invite a new one with **Register partner**.
At the first start the database has ABA Bank, BYD and Oinion with starting prices and loan terms. Each partner changes its own in the portal.

## Put it on Render

One image runs everything. Render adds the HTTPS address, and the database is a Render Postgres.

1. Build the image and push it to a **private** Docker Hub repository:

       docker build --platform linux/amd64 -t YOUR_DOCKER_NAME/grabev:1 .
       docker push YOUR_DOCKER_NAME/grabev:1

2. On Render, create a **Postgres** database: version 16, region Singapore. Copy its internal URL.
3. Create a **Web Service** from **Existing Image**, same region, with a Docker Hub access token as the credential.
4. Set the health check path to `/healthz` and add these variables:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | The database's internal URL |
| `GRAB_ADMIN_EMAIL`, `GRAB_ADMIN_PASSWORD` | The first Grab staff account, with a new strong password |
| `SECRET` | A long random text. Keep a copy and never change it |

On the free plan the site sleeps after 15 minutes without visitors, and the database expires after 30 days.
To update, push a new tag and choose it in the service's settings.

## Not connected yet

- Grab's own systems: staff type in the driver's record.
- SMS: phone numbers are not confirmed with a code.
- Payments: daily repayments are not collected or recorded.

More: [backend](backend/README.md), [driver app](mobile/README.md), [portal](partner/README.md).
