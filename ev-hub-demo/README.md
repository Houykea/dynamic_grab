# GrabEV demo

Mock of the GrabEV for the pitch: no backend, no internet needed, all data is sample data.

## Run

From the repository root:

    npm install   # once
    npm run hub   # opens on http://localhost:5190

## Folders

| Folder | What it is | Used by |
|---|---|---|
| `partner-portal/` | Review and approve partner deals | Grab staff |
| `fleet-dashboard/` | Overview, Onboard, Finance, Charge, Maintain, Trade-in | Fleet owner |
| `driver-mock/` | Stand-in for the driver app | Driver |
| `passenger-booking/` | Stand-in for the EV option Grab riders already have | Passenger |
| `ev-hub-shared/` | Sample data, actions and small UI parts | All of the above |
| `ev-hub-demo/` | The one web page that shows the four screens | The pitch |

`mobile/` is the real driver app. While `npm run hub` is running, its web preview on the same computer is linked to the dashboards (`shared-api.js`):

- the charging discount Grab approves in the partner portal shows in the app
- "Ask my fleet for repair" in the app appears in the fleet dashboard, and the fleet's answer shows in the app
- the app driver's plan, Credit Wallet, amount owed and Battery Fund show in the fleet dashboard

A real phone is not linked: the dashboard server only listens on this computer.

## Demo script

1. Partner portal: approve the Charge+ deal and the partner bank deal.
2. Fleet dashboard, Onboard: add an EV tuk-tuk and invite its driver.
3. Fleet dashboard, Finance: apply for the fleet loan.
4. Phones, driver app: verify by phone (code 1234), then Start charging, then Stop charging.
5. Phones, rider app: book a green EV ride, then Finish trip.
6. Driver app, Home: choose a problem and Request repair.
7. Fleet dashboard: Overview shows the alert. In Maintain, Send mechanic, then Mark done.
8. Fleet dashboard: Trade-in.

**Reset demo** restores the sample data.

## Charging rate

Partner portal, Charge+ deal: Grab staff change the driver discount. The fleet Charge tab and the driver app follow at once.
The normal price belongs to Charge+. The driver app follows the discount once the deal is approved or declined. The banner pictures still say 15%.

## Connecting a real backend later

Rewrite `ev-hub-shared/actions.js` so each action calls the backend. The screens do not change.
