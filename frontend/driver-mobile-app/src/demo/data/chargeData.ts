import { riel } from './types'

// ---- Charge+ partnership (Option C: linked account, Grab price at the charger) ----
// Sample numbers. Real price and discount come from the Grab x Charge+ contract.
export const UC_PRICE = 750 // KHR per kWh, public price seen in the Charge+ app
export const GRAB_DISCOUNT = 0.15
/** What a Grab driver pays per kWh at a discount in percent, e.g. 15 gives 637.5 */
export const grabPriceAt = (percent: number) => (UC_PRICE * (100 - percent)) / 100

// The two IDs that get tied together when the driver links
export const GRAB_DRIVER_ID = 'D-1042'
export const UC_ACCOUNT_ID = 'U-5521'
export const UC_PHONE = '+855 12 345 678'
export const UC_PHONE_MASKED = '+855 12 *** 678'

// Demo charging session
export const DEMO_KWH = 10
export const DEMO_CHARGER = { id: 'AEON-03', plug: 'Type 2 AC · 7 kW' }

/** Charging networks Grab works with. The driver links one of them. */
export const NETWORKS = [
  { id: 'p-uc', name: 'Charge+', account: 'U', note: 'Stations across Phnom Penh' },
  { id: 'p-unify', name: 'UnifyCharge', account: 'UC', note: 'Fast chargers in the city and on highways' },
] as const
export type NetworkId = (typeof NETWORKS)[number]['id']
export const networkOf = (id: NetworkId) => NETWORKS.find((n) => n.id === id)!

export type ChargeSession = { place: string; time: string; kwh: number; paid: number; saved: number; method?: 'swap' | 'socket' }

export type ChargeState = {
  linked: boolean
  network: NetworkId
  balance: number // Charge+ balance (lives at Charge+, not in Grab)
  sessions: ChargeSession[]
}

export const initialCharge: ChargeState = { linked: false, network: 'p-uc', balance: 4000, sessions: [] }

/** Price per kWh, e.g. "៛637.5" */
export const rate = (n: number) => '៛' + (Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(1))

export const costOf = (kwh: number, linked: boolean, grab: number) => Math.round(kwh * (linked ? grab : UC_PRICE))
export const savedOf = (kwh: number, grab: number) => Math.round(kwh * UC_PRICE) - costOf(kwh, true, grab)

export const totalSaved = (c: ChargeState) => c.sessions.reduce((s, x) => s + x.saved, 0)
export const savedLabel = (c: ChargeState) => riel(totalSaved(c))
