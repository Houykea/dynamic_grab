# Partner portal

The website for Grab staff, banks and EV makers. Made with React, Vite and TypeScript.

To just use the portal, follow the [main guide](../../backend/GUIDE.md). This page is for changing it.

## Run it while you work

You need Node 22, and the site running on your PC (see the main guide). In this folder:

```powershell
npm install
npm run dev
```

Open http://localhost:5173/partner/. It uses the data of the site at http://localhost:8090, and your changes show at once.

If your site has another address, set it first: `$env:BACKEND_URL="http://localhost:9000"`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the portal while you change it |
| `npm run lint` | Finds mistakes in the code |
| `npm run build` | Checks the types and makes the pages in `dist/`. Docker does this for you |

## Where things are

| Path | What is in it |
| --- | --- |
| `src/Site.tsx` | The public first page |
| `src/SignIn.tsx` | Sign in, and the page behind an invite link |
| `src/Console.tsx` | The menu after signing in |
| `src/sections/` | The pages in the menu |
| `../partner-management/src/` | The Grab staff screens: add a partner and let them start, check drivers, manage accounts |
| `src/sections/Applications.tsx` | Requests, loans and rentals |
| `src/sections/Payments.tsx` | The driver's payments |
| `src/store.tsx` | The data, loaded again every 2.5 seconds |

## Who sees which menu

| Account | Pages |
| --- | --- |
| Grab staff | Dashboard, Partners, Package offers, Applications, Driver accounts, Portal accounts |
| Bank | Applications, Active loans, Loan offers, EV models |
| EV maker | Applications, EV models, Loan offers |

Banks and EV makers also have **Activity log**, **Connect your system** and **API docs**. A new partner sees **Get started** first, until Grab lets them start.
