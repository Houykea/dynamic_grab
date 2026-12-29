# Driver app

The app drivers use, in Khmer and English. Made with Expo (React Native) and TypeScript.

To just use the app, follow the [main guide](../../backend/GUIDE.md). This page is for changing it.

## Made-up data (no backend)

Start with `EXPO_PUBLIC_MOCK=1 npm start` (in PowerShell: `$env:EXPO_PUBLIC_MOCK="1"`, then `npm start`) and the app never calls the backend: `src/lib/mock.ts` gives the answers. Without it, the app uses the real backend. Never set it for real drivers.

The EVs and the driver are made up. The loans are what lenders in Cambodia publish (`src/data/bank-loans.ts`), but nobody has confirmed them with the lenders yet.

### A real AI for the EV agent

With a Gemini key, the EV agent uses Gemini while everything else stays made up. Put `GEMINI_API_KEY=your key` in `backend/.env` and start again with `npm start`. The tag at the top of the agent then says Gemini. Without a key, it gives ready-made answers. `dev/agent.mjs` does this on your PC only: the key is never in the app, and a built app does not use it. On Gemini's free tier Google may use what you type, so do not type real personal details.

## Run it while you work

You need Node 22, and the site running on your PC (see the main guide). Then use a phone with the **Expo Go** app:

1. Open the site to your phone. See [Open it on a phone](../../backend/GUIDE.md#open-it-on-a-phone).
2. In PowerShell, in this folder, with your PC's address:

   ```powershell
   npm install
   $env:EXPO_PUBLIC_SITE_URL="http://192.168.1.10:8090"
   npm start
   ```

3. Scan the QR code with the phone.

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Runs the app for your phone |
| `npm run typecheck` | Finds type mistakes |
| `npm test` | Tests the charging rules |
| `npm run build` | Makes the web version in `dist/`. Docker does this for you |

## Where things are

| Path | What is in it |
| --- | --- |
| `src/screens/loans.tsx` | Loans, rentals and the driver's request |
| `src/screens/auth.tsx` | Sign in, sign up, asking Grab for the check, waiting for the answer |
| `src/screens/home.tsx` | Home: the map and the sheet over it |
| `src/screens/earnings.tsx` | What the driver earned, month by month |
| `src/screens/inbox.tsx` | The Inbox: news about the request |
| `src/screens/assistant.tsx` | The assistant: an AI agent that answers and gets a request ready. The agent itself is in `backend/server/agent.mjs` |
| `src/screens/account.tsx` | The driver's account, details and password |
| `src/demo/` | Screens with made-up data: trips, wallet, charging, bookings, chats. They carry a small Demo tag and never touch the server |
| `src/demo/screens/places.tsx` | Battery swap and wall socket places |
| `src/demo/data/chargenet/` | The charging rules and their tests |
| `src/lib/dict.ts` | Khmer words (`src/demo/dict.ts` for the demo screens) |
| `src/lib/api.ts` | Calls to the server |
| `src/lib/store.tsx` | The driver's data, loaded again every 3 seconds |

## Change a word

The English text in the code is the key to its Khmer text in `src/lib/dict.ts` or `src/demo/dict.ts`. If you change one, change the other to match. Without a match, the app shows English.

## When something goes wrong

| Problem | What to do |
| --- | --- |
| The phone cannot load the app | Check that both are on the same Wi-Fi, and that the address is your PC's |
| The app opens but shows no data | Open the site's address in the phone's browser. If that fails, the site is not open to your Wi-Fi |
