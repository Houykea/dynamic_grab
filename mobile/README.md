# Driver app

Expo (React Native) and TypeScript, in Khmer and English. The server gives it everything it shows.

- `src/screens`: `auth` (sign in, sign up, waiting for Grab), `loans` (the main tab and the page of each loan or rental), `updates`, `account`
- `src/lib`: `api` (calls to the server), `store` (what the driver sees, refreshed every 3 seconds), `dict` (English to Khmer)

`npm run build` makes the web version in `dist/`, which the server shows at `/`. `npm run typecheck` checks the types.

## On a phone with Expo Go

Open the server to your Wi-Fi first (see `.env.example`). Then:

    npm install
    EXPO_PUBLIC_SITE_URL=http://192.168.1.10:8090 npm start

Scan the QR code. Use your own computer's address.
