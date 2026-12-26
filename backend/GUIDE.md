# Grab EV

Grab drivers in Cambodia use this to get an electric vehicle (EV) with a loan, or by renting one.

| Who | What they do here |
| --- | --- |
| Driver | Compares loans and rentals, sends a request, follows it |
| Bank | Says yes or no to a loan, adds the driver's payments |
| EV maker | Rents or sells the EV, gives it to the driver |
| Grab staff | Check new drivers, add banks and EV makers |

## Start it on your PC

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/). Open it and wait until it is running.

1. Open PowerShell in this folder (`backend`).
2. Make your settings file:

   ```powershell
   copy .env.example .env
   ```

3. Open `.env`. Fill in `GRAB_ADMIN_EMAIL` and `GRAB_ADMIN_PASSWORD` (8 characters or more). This is the first Grab staff account.
4. Start:

   ```powershell
   docker compose up -d --build
   ```

   The first time takes a few minutes.

## Open it

| Page | Address |
| --- | --- |
| Driver app | http://localhost:8090 |
| Portal for Grab staff, banks and EV makers | http://localhost:8090/partner |
| API docs for partners | http://localhost:8090/v1/docs |

## Try it from start to end

A new database is empty, so do these steps in order.

1. **Grab staff:** sign in to the portal with the account from `.env`. Open **Partners** and add a bank and an EV maker.
2. **Bank and EV maker:** open the invite link, choose a password, add your loan or EV, try the API in the sandbox if you connect your own system, and ask to start.
3. **Grab staff:** open each partner and click **Let them start**.
4. **Driver:** create an account in the driver app.
5. **Grab staff:** check the driver under **Driver accounts**.
6. **Driver:** choose an EV and a loan or rental, then apply.
7. **Bank** (loan) or **EV maker** (rent): say yes or no.
8. **EV maker:** get the EV ready and give it to the driver.
9. **Bank** or **EV maker:** add each payment the driver makes. The driver sees it too.

One browser holds one sign-in at a time. Use a private window for the second person.

## Everyday commands

| To do this | Run |
| --- | --- |
| Start | `docker compose up -d` |
| Start after the code changed | `docker compose up -d --build` |
| Stop (your data stays) | `docker compose down` |
| See if it runs | `docker compose ps` |
| See messages and errors | `docker compose logs site` |

**Be careful:** `docker compose down -v` deletes all data for good.

## Send invites by email

This is optional. Without it, Grab staff copy the invite link and send it.

1. Make a free account at [Brevo](https://www.brevo.com).
2. In Brevo, open **Settings > Senders, Domains, IPs > Senders**. Add your email and confirm it with the code.
3. Make an [API key](https://account.brevo.com/advanced/api).
4. Put both in `.env`. Never share the key:

   ```
   BREVO_API_KEY=your key
   MAIL_FROM=the email you confirmed
   ```

5. Run `docker compose up -d`.

- Emails from a Gmail address may go to spam. Your own domain in Brevo fixes that.
- On your PC the link in the email starts with `localhost`, so it opens only on your PC.

## See the data

Connect with a database app such as TablePlus:

| Field | Value |
| --- | --- |
| Host | `127.0.0.1` |
| Port | `5435` |
| User | `postgres` |
| Password | `postgres` |
| Database | `evp` |
| SSL | off |

Accounts are in the schema `hosting`. Applications and payments are in `public`.

If you use Supabase, look in its **Table Editor** instead. Choose the schema at the top left.

## Use Supabase for the database

Without this, the data is only on your PC. With Supabase it is online, and it works with Render.

1. Make a project at [Supabase](https://supabase.com), in the region **Southeast Asia (Singapore)**. Use a database password with only letters and numbers.
2. Click **Connect** at the top of the project. Copy the link under **Session pooler**, not the direct one.
3. Put it in `.env`. Replace `[YOUR-PASSWORD]`, with its brackets, with your database password. Add a long random `SECRET` too:

   ```
   DATABASE_URL=postgresql://postgres.abc:your-password@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres
   SECRET=a long random text
   ```

4. Run `docker compose up -d`. The first start makes the tables.

- Never share the link or `SECRET`. The link has your password in it.
- The new database starts empty. Your old data stays on your PC. To go back to it, remove `DATABASE_URL` and `SECRET` from `.env` and run `docker compose up -d`.
- Use the same `SECRET` everywhere, and run the site in only one place at a time, on your PC or on Render.
- On the free plan, the project pauses after about a week with little use. Open Supabase and click **Resume project**. No data is lost.
- Supabase also has a public web API for the database. The site closes it for all its tables at every start.

## Ports

A port is like a door number. The left one is on your PC, the right one is inside Docker.

```
Your PC                          Docker

browser    localhost:8090  --->  site  :8080   driver app, portal, API
                                  |
                                  v
TablePlus  localhost:5435  --->  db    :5432   database
```

You always use the left number. To change it, edit it under `ports` in `docker-compose.yml`. For 8090, also set `PUBLIC_URL` in `.env` to the new address.

## Open it on a phone

The phone and the PC must be on the same Wi-Fi.

1. Run `ipconfig` and find your PC's IPv4 address, for example `192.168.1.10`.
2. Put these in `.env`, with your address:

   ```
   PUBLIC_URL=http://192.168.1.10:8090
   SITE_BIND=0.0.0.0
   ```

3. Run `docker compose up -d` and open that address on the phone. If Windows asks, allow access.

## Put it on Render

One Docker image has everything. Render gives it a public `https://` address.

1. Make a **private** repository on Docker Hub. Then build the image and push it:

   ```powershell
   docker build --platform linux/amd64 -f Dockerfile -t YOUR_DOCKER_NAME/grabev:1 ..
   docker push YOUR_DOCKER_NAME/grabev:1
   ```

2. Make the database on Supabase. See [Use Supabase for the database](#use-supabase-for-the-database).
3. Make a **Web Service** from **Existing Image**, in the region Singapore. Use a Docker Hub access token to let Render read the image.
4. Set the health check path to `/healthz`.
5. Add these environment variables:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | The same link as in your `.env` |
   | `GRAB_ADMIN_EMAIL` | Email of the first Grab staff account |
   | `GRAB_ADMIN_PASSWORD` | A new, strong password |
   | `SECRET` | The same text as in your `.env`. Keep a copy and never change it |
   | `BREVO_API_KEY`, `MAIL_FROM` | Only if you want email invites |

To update later, push a new number (`grabev:2`) and choose it in the service's settings.

The email and password count only when the database is new. If you already used it on your PC, sign in with that account.

On the free plan, the site sleeps after 15 minutes without visitors. The next visit takes about a minute.

## When something goes wrong

| Problem | What to do |
| --- | --- |
| `Cannot connect to the Docker daemon`, or an error about a `pipe` | Docker Desktop is not running. Open it and wait |
| `Copy .env.example to .env and fill it in` | `.env` is missing, or a value in it is empty. See [Start it on your PC](#start-it-on-your-pc) |
| `port is already allocated` | Another program uses the port. Close it, or change the left number. See [Ports](#ports) |
| The page does not open | Wait a minute, then run `docker compose ps` and `docker compose logs site` |
| You see the old version | Run `docker compose up -d --build` and reload the page |
| You changed the password in `.env` but it does not work | `.env` sets the password only at the first start. Later, use **Change password** in the portal |
| `password authentication failed` | The database password in `DATABASE_URL` is wrong. You can make a new one in Supabase under **Database Settings** |
| `ENOTFOUND`, `ENETUNREACH` or a timeout | Check that `DATABASE_URL` is the **Session pooler** link, and that the Supabase project is not paused |
| `Too many wrong passwords` | Wait 15 minutes |
| Someone forgot their password | Grab staff make a new one under **Driver accounts** or **Portal accounts** |
| The driver sees no loans or EVs | Add a bank and an EV maker first, and let them start |
| `Email not sent` | Run `docker compose logs site` to see why. Check the key and the sender email in `.env`. For `unrecognised IP address`, allow it in Brevo under **Settings > Security > Authorized IPs** |

## Not ready yet

- It does not connect to Grab's own systems. Grab staff type in the driver's numbers.
- It does not check phone numbers with an SMS code.
- It does not move money. The bank or EV maker adds what it received.

## The code

| Folder | What is in it |
| --- | --- |
| [`frontend/driver-mobile-app/`](../frontend/driver-mobile-app/README.md) | The driver app |
| [`frontend/partner-web-portal/`](../frontend/partner-web-portal/README.md) | The portal for banks and EV makers, and the one build that serves the whole portal |
| `frontend/partner-management/` | The Grab staff screens of the portal. Built as part of `frontend/partner-web-portal/` |
| [`backend/`](README.md) | The server, the partner API and the database |
