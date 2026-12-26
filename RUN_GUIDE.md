# How to run Grab EV (dynamic_grab)

Run every command from the project folder, `dynamic_grab`.

## Navigation: what is where

| Part | Folder | What it is | Address (Docker) |
| --- | --- | --- | --- |
| Backend | `backend/` | Node server, partner API (NestJS), Postgres | http://localhost:8090 |
| Driver mobile app | `frontend/driver-mobile-app/` | Expo (React Native) app for drivers | http://localhost:8090 |
| Partner web portal | `frontend/partner-web-portal/` | React + Vite site for banks, EV makers, Grab staff | http://localhost:8090/partner |
| Partner management | `frontend/partner-management/` | Grab staff pages. Built inside the partner web portal, no separate run | http://localhost:8090/partner (sign in as Grab staff) |
| API docs | `backend/` | Swagger for partners | http://localhost:8090/v1/docs |

Everything depends on the backend. Start it first.

## 1. Docker (backend + database)

Requirements: Docker Desktop, open and fully running (wait until it says "Engine running").

```powershell
cd backend

# First time only
Copy-Item .env.example .env
# Edit .env: set GRAB_ADMIN_EMAIL and GRAB_ADMIN_PASSWORD (8+ characters)

docker compose up -d --build
```

The first build takes a few minutes. The Docker image also builds the driver app (web version) and the portal, so after this step http://localhost:8090 and http://localhost:8090/partner already work.

Check it:

```powershell
docker compose ps
Invoke-WebRequest http://localhost:8090/healthz -UseBasicParsing
```

Everyday commands (run in `backend/`):

| To do this | Run |
| --- | --- |
| Start | `docker compose up -d` |
| Start after code changes | `docker compose up -d --build` |
| Stop (data stays) | `docker compose down` |
| Logs | `docker compose logs site` |
| Wipe all data | `docker compose down -v` (deletes everything) |

Database (TablePlus or similar): host `127.0.0.1`, port `5435`, user `postgres`, password `postgres`, database `evp`, SSL off.

## 2. Driver mobile app

### Option A: through Docker (simplest)

Open http://localhost:8090 in the browser. Nothing else to run.

### Option B: Expo on a phone (for development)

Requirements: Node 22, the Expo Go app, phone and PC on the same Wi-Fi, backend running.

1. Find your PC's IPv4 address with `ipconfig` (for example `192.168.1.10`).
2. In `backend/.env` set the following, then run `docker compose up -d` in `backend/`:

   ```
   PUBLIC_URL=http://192.168.1.10:8090
   SITE_BIND=0.0.0.0
   ```

   Allow access if Windows Firewall asks.
3. Check that `http://192.168.1.10:8090` opens in the phone's browser.
4. Start Expo:

   ```powershell
   cd frontend\driver-mobile-app
   npm install
   $env:EXPO_PUBLIC_SITE_URL="http://192.168.1.10:8090"
   npm start
   ```

5. Scan the QR code with Expo Go.

Other commands: `npm run typecheck`, `npm test`, `npm run build`.

### Option C: Expo in the PC browser

With the backend running, `npm start` in `frontend/driver-mobile-app/`, then open http://localhost:8081. Your changes show at once, with the data of the backend at port 8090. If the backend uses another address, set `$env:BACKEND_URL="http://localhost:9000"` first.

### The AI assistant

Set `GEMINI_API_KEY` or `ANTHROPIC_API_KEY` in `backend/.env`, then run `docker compose up -d` in `backend/`. If both are set, Gemini is used. Without a key, the app says the assistant is not switched on.

## 3. Partner web portal (and partner management)

### Option A: through Docker

Open http://localhost:8090/partner and sign in with the Grab admin account from `.env`. Grab staff see the partner management pages: Dashboard, Partners, Package offers, Applications, Driver accounts, Portal accounts.

### Option B: dev mode with hot reload

Requirements: Node 22, backend running on http://localhost:8090.

```powershell
cd frontend\partner-web-portal
npm install
npm run dev
```

Open http://localhost:5173/partner/. It uses the data of the backend at port 8090. If the backend uses another address:

```powershell
$env:BACKEND_URL="http://localhost:9000"
npm run dev
```

Other commands: `npm run lint`, `npm run build`.

Partner management has no run command of its own. Edit files in `frontend/partner-management/src/` and they show up in the portal dev server.

## 4. Try the whole flow

A new database is empty. Do these in order. Use a private window for the second person, because one browser keeps one sign-in.

1. **Grab staff:** sign in at `/partner`. Open **Partners** and add a bank and an EV maker.
2. **Bank and EV maker:** open the invite link, set a password, add a loan or EV, run the tests, ask to start.
3. **Grab staff:** open each partner and click **Let them start**.
4. **Driver:** create an account in the driver app.
5. **Grab staff:** check the driver under **Driver accounts**.
6. **Driver:** choose an EV and a loan or rental, then apply.
7. **Bank** (loan) or **EV maker** (rent): approve or reject.
8. **EV maker:** hand over the EV.
9. **Bank** or **EV maker:** add each payment. The driver sees it.

## 5. Run without Docker (optional)

Requirements: Node 22 and Postgres 16. From the project root:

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

Open http://localhost:8080 (driver app) and http://localhost:8080/partner (portal).

## 6. Troubleshooting

| Problem | Fix |
| --- | --- |
| `failed to connect to the docker API` or a `pipe` error | Docker Desktop is not running. Open it and wait |
| `Copy .env.example to .env and fill it in` | `.env` is missing or `GRAB_ADMIN_EMAIL` / `GRAB_ADMIN_PASSWORD` is empty |
| `port is already allocated` | Another program uses 8090 or 5435. Close it or change the left port number in `docker-compose.yml` |
| "No connection" in the driver app | The backend is not running. On `localhost:8081`, also check `BACKEND_URL` |
| Phone cannot load the app | Same Wi-Fi? Correct PC IP? `SITE_BIND=0.0.0.0` set? Firewall allowed? |
| Old version shows | `docker compose up -d --build`, then reload |
| Password in `.env` does not work | `.env` only sets it on first start. Use **Change password** in the portal |
| Driver sees no loans or EVs | Add a bank and an EV maker first and let them start |
| `Too many wrong passwords` | Wait 15 minutes |
