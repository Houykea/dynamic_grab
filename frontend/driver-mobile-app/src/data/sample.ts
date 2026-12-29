// Data to show the whole app without a backend. The EVs, prices, rentals and the driver are invented. The loans are not: see bank-loans.ts.
import { EV_EXTRA_PER_TRIP } from '@/demo/data/ev'
import type { GrabRecord } from '@/lib/api'
import { BANK_LOANS } from './bank-loans'
import type { Kind, Model, Offer } from './loans'

/**
 * true: the app runs on made-up data and never calls the backend (lib/mock answers instead).
 * It is off, so the app uses the real backend, unless you start it with EXPO_PUBLIC_MOCK=1. Never set that for real drivers.
 */
export const MOCK = process.env.EXPO_PUBLIC_MOCK === '1'
/** true: the chat on the EV front desk answers with ready-made answers on this phone, and calls no server. Set false when backend/server/agent.mjs is ready. */
export const ASSISTANT_DEMO = true

const PREFIX = 'sample-'

const ev = (id: string, maker: string, kind: Kind, name: string, price: number, range: number, battery: number): Model => ({ id: PREFIX + id, makerId: `p-${maker.split(' ')[0].toLowerCase()}`, maker, kind, name, range, battery, warranty: 36, price })
const rental = (m: Model, daily: number, deposit: number, trialDays: number, rtb: Offer['rtb'] = null): Offer => ({ id: `${m.id}-offer`, makerId: m.makerId, maker: m.maker, modelId: m.id, rent: { daily }, rtb, trialDays, deposit })

const tuktuk = ev('tuktuk', 'Oinion', 'tuk-tuk', 'E-tuk-tuk', 3200, 120, 7)
const tuktukPlus = ev('tuktuk-plus', 'BYD', 'tuk-tuk', 'E-tuk-tuk Plus', 4300, 160, 10)
const moto = ev('moto', 'Oinion', 'moto', 'E-moto', 1500, 90, 3)
const car = ev('car', 'AION Cambodia', 'car', 'EV car', 18000, 400, 50)

export const SAMPLE = {
  products: BANK_LOANS,
  models: [tuktuk, tuktukPlus, moto, car],
  offers: [rental(tuktuk, 5, 50, 3, { daily: 7, months: 36 }), rental(tuktukPlus, 6.5, 80, 3), rental(moto, 2.5, 30, 2), rental(car, 18, 200, 2)],
}

/** What Grab knows about the made-up driver, with the last 6 months of earnings. */
export function sampleRecord(checkedAt = 0, avgMonthly = 600): GrabRecord {
  const now = new Date()
  const monthly = [580, 610, 560, 620, 600, 630].map((earnings_usd, i) => ({ month: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 6 + i, 1)).toISOString().slice(0, 7), earnings_usd: Math.round((earnings_usd * avgMonthly) / 600) }))
  return { grabMonths: 14, tripsPerMonth: 300, rating: 4.8, avgMonthly, avgDaily: Math.round((avgMonthly / 30) * 100) / 100, monthly, checkedAt: new Date(checkedAt || Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString() }
}

/**
 * What fuel and charging cost the made-up driver a day, in US dollars: 10 trips, at the same cost per trip as the rest of
 * the app (demo/data/ev: charging about 130 riel, fuel 300 riel more) and 4,000 riel to the dollar.
 */
export const ENERGY_A_DAY = { fuel: (10 * (130 + EV_EXTRA_PER_TRIP)) / 4000, charging: (10 * 130) / 4000 }
