# GrabEV

Grab drivers in Cambodia use this to get an electric vehicle with a loan, or by renting one.

## Folders

| Folder | What it is |
| --- | --- |
| `frontend/driver-mobile-app/` | The driver app (Android and iPhone) |
| `frontend/partner-web-portal/` | The website for banks and EV makers |
| `frontend/partner-management/` | The Grab staff pages of that website |
| `backend/` | The server, the partner API and the database |

## Start it

You need Docker Desktop. The first time, copy `backend/.env.example` to `backend/.env` and fill in the admin email and password.

```sh
cd backend
docker compose up -d --build
```

Then open http://localhost:8090. The portal is at http://localhost:8090/partner.

More help: [backend/GUIDE.md](backend/GUIDE.md)
