// Made-up data, so the whole app can be shown without a backend. Every bank offer, EV and price here is invented.
import { EV_EXTRA_PER_TRIP } from '@/demo/data/ev'
import type { GrabRecord } from '@/lib/api'
import type { Kind, Model, Offer, Product } from './loans'

/**
 * true: the app runs on made-up data and never calls the backend (lib/mock answers instead).
 * Set it to false to use the real backend, and always before real drivers use the app.
 */
export const MOCK = false
/** true: the chat on the EV front desk answers with ready-made answers on this phone, and calls no server. Set false when backend/server/agent.mjs is ready. */
export const ASSISTANT_DEMO = true

const PREFIX = 'sample-'

// The head offices and phone numbers are real (from the banks' own pages and the Cambodia Microfinance Association, December 2026). The loans are not.
const OFFICES: Record<string, Product['office']> = {
  aba: { address: '141 and 148 Preah Sihanouk Blvd, Phnom Penh', phone: '1800 203 203' },
  acleda: { address: '61 Preah Monivong Blvd, Phnom Penh', phone: '023 998 777' },
  wing: { address: '721 Preah Monivong Blvd, Phnom Penh', phone: '023 999 989' },
}

const ALL: Kind[] = ['tuk-tuk', 'moto', 'car']
const bank = (id: string, name: string, title: string, rateMin: number, rateMax: number, months: number[], downPct: number, approvalDays: number, grabMonths: number): Product => ({
  id: PREFIX + id,
  bankId: `p-${id}`,
  bank: name,
  name: title,
  kinds: ALL,
  amountMax: 25000,
  rateMin,
  rateMax,
  months,
  downPct,
  approvalDays,
  rules: { grabMonths, minRating: 4.5, maxShare: 0.4, minEarnings: 0 },
  docs: ['earnings', 'quote', 'id', 'family', 'licence', 'selfie'],
  office: OFFICES[id],
})
const ev = (id: string, maker: string, kind: Kind, name: string, price: number, range: number, battery: number): Model => ({ id: PREFIX + id, makerId: `p-${maker.split(' ')[0].toLowerCase()}`, maker, kind, name, range, battery, warranty: 36, price })
const rental = (m: Model, daily: number, deposit: number, trialDays: number, rtb: Offer['rtb'] = null): Offer => ({ id: `${m.id}-offer`, makerId: m.makerId, maker: m.maker, modelId: m.id, rent: { daily }, rtb, trialDays, deposit })

const tuktuk = ev('tuktuk', 'Oinion', 'tuk-tuk', 'E-tuk-tuk', 3200, 120, 7)
const tuktukPlus = ev('tuktuk-plus', 'BYD', 'tuk-tuk', 'E-tuk-tuk Plus', 4300, 160, 10)
const moto = ev('moto', 'Oinion', 'moto', 'E-moto', 1500, 90, 3)
const car = ev('car', 'AION Cambodia', 'car', 'EV car', 18000, 400, 50)

export const SAMPLE = {
  products: [bank('aba', 'ABA Bank', 'EV loan', 7, 9, [24, 36, 48], 10, 3, 6), bank('acleda', 'ACLEDA Bank', 'EV loan', 8, 10, [24, 36], 15, 5, 6), bank('wing', 'Wing Bank', 'EV loan', 9, 12, [24, 36], 10, 2, 24)],
  models: [tuktuk, tuktukPlus, moto, car],
  offers: [rental(tuktuk, 5, 50, 3, { daily: 7, months: 36 }), rental(tuktukPlus, 6.5, 80, 3), rental(moto, 2.5, 30, 2), rental(car, 18, 200, 2)],
}

/** What Grab knows about the made-up driver, with the last 6 months of earnings. */
export function sampleRecord(checkedAt = 0): GrabRecord {
  const now = new Date()
  const monthly = [580, 610, 560, 620, 600, 630].map((earnings_usd, i) => ({ month: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 6 + i, 1)).toISOString().slice(0, 7), earnings_usd }))
  return { grabMonths: 14, tripsPerMonth: 300, rating: 4.8, avgMonthly: 600, avgDaily: 20, monthly, checkedAt: new Date(checkedAt || Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString() }
}

/**
 * What fuel and charging cost the made-up driver a day, in US dollars: 10 trips, at the same cost per trip as the rest of
 * the app (demo/data/ev: charging about 130 riel, fuel 300 riel more) and 4,000 riel to the dollar.
 */
export const ENERGY_A_DAY = { fuel: (10 * (130 + EV_EXTRA_PER_TRIP)) / 4000, charging: (10 * 130) / 4000 }
