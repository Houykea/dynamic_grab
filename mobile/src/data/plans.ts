// The three ways to get an EV, following lifecycle/plan_*.png.
// All figures are sample values: replace them with partner data.
import { RIEL_PER_USD } from './ev'

export type Way = 'rent' | 'own' | 'loan'
/** 'mine' = the driver registered an EV they already had */
export type Plan = Way | 'mine'

export const PLANS: Record<Plan, [name: string, detail: string]> = {
  rent: ['Renting', 'From $5 a day, no deposit'],
  own: ['Trade-in', 'Old tuk-tuk counts up to 40%'],
  loan: ['EV Smart Loan', '5–10% interest a year'],
  mine: ['My own EV', 'No daily payment to Grab'],
}

export type Stage =
  | 'booked' // rent: pick-up booked · own: value check booked
  | 'valued' // own: hub has valued the old tuk-tuk
  | 'traded' // own: tuk-tuk traded in, EV ready to collect
  | 'shared' // loan: earnings shared with the bank
  | 'offered' // loan: bank sent a rate
  | 'signed' // loan: signed, EV ready to collect
  | 'driving' // has the EV and pays daily
  | 'owned' // fully paid, no more payments

export type Journey = {
  way: Way
  stage: Stage
  daysPaid: number
  owed?: number // riel still unpaid
  lateDays?: number // days in a row with money owed
  model?: string
  hub?: string
  day?: string
  down?: number // loan down payment, %
  years?: number // loan length
  condition?: Condition // trade-in: result of the hub's value check
}

export const STEPS: Record<Way, [title: string, sub: string][]> = {
  rent: [
    ['Pick "Rent"', 'In Try out EV'],
    ['Book pick-up', 'Choose a day'],
    ['Pick up EV', 'At a Grab hub'],
    ['Drive & earn', 'Charging included'],
    ['Pay daily', '$5 from earnings'],
    ['Stop or switch', 'Return, or apply to own'],
  ],
  own: [
    ['Pick "Own"', 'In Try out EV'],
    ['Value check', 'Free, at a Grab hub'],
    ['Sign agreement', 'Old tuk-tuk counts up to 40%'],
    ['Get your EV', 'Warranty starts'],
    ['Pay daily', 'From earnings'],
    ["It's yours", 'After 4 years'],
  ],
  loan: [
    ['Check my rate', 'In Try out EV'],
    ['Share earnings', 'Only with your OK'],
    ['Bank offers rate', '5–10%, in Inbox'],
    ['Sign', 'Pick EV with the bank'],
    ['Get your EV', 'Registered to you'],
    ['Pay daily', 'From earnings'],
  ],
}

export const LATE_DAYS_BEFORE_CALL = 3
export const needsCall = (j: Journey | null) => (j?.lateDays ?? 0) > LATE_DAYS_BEFORE_CALL

/** Money taken off what is owed. The plan ends once every day is paid and nothing is owed. */
export function settle(j: Journey, owed: number, daysPaid = j.daysPaid): Journey {
  const total = totalDays(j)
  const done = total > 0 && daysPaid >= total && owed === 0
  return { ...j, daysPaid, owed, lateDays: owed ? j.lateDays : 0, stage: done ? 'owned' : j.stage }
}

/** Index of the step the driver is on; 6 = all done. */
export function stepIndex(way: Way, stage?: Stage) {
  if (stage === 'owned') return 6
  if (way === 'rent') return !stage ? 1 : stage === 'booked' ? 2 : 4
  if (way === 'own') return !stage || stage === 'booked' ? 1 : stage === 'valued' ? 2 : stage === 'traded' ? 3 : 4
  return !stage ? 1 : stage === 'shared' ? 2 : stage === 'offered' ? 3 : stage === 'signed' ? 4 : 5
}

export const PLAN_MODELS = ['Bajaj RE E-TEC', 'Piaggio Ape E-City']
export const EV_PRICE_USD: Record<string, number> = { 'Bajaj RE E-TEC': 4200, 'Piaggio Ape E-City': 4800 }
export const HUBS = ['Toul Kork', 'Chamkar Mon', 'Daun Penh']
export const PICK_DAYS = ['Mon 9 May', 'Tue 10 May', 'Wed 11 May']

/** The old tuk-tuk counts for a share of the new EV's price, by its condition (never above 40%). */
export type Condition = 'Good' | 'Fair' | 'Poor'
export const TRADE_PERCENT: Record<Condition, number> = { Good: 40, Fair: 25, Poor: 10 }
export const TRADE_YEARS = 4
export const SUPPLIER_RATE = 0.075 // sample: the EV supplier or fleet sets it
/** Every driver keeps at least this much in the Credit Wallet to receive bookings. */
export const MIN_WALLET = 40000
export const BANK_RATE = 0.075 // rate the bank offers, within 5–10%
export const DOWN_PERCENTS = [0, 10, 20]
export const LOAN_YEARS = [2, 3, 4]

/** Average cost per day of a monthly-repaid loan. */
export function loanPerDay(price: number, downPercent: number, years: number, yearlyRate: number) {
  const amount = price * (1 - downPercent / 100)
  const r = yearlyRate / 12
  const monthly = (amount * r) / (1 - (1 + r) ** -(years * 12))
  return (monthly * 12) / 365
}

export function dailyUsd(j: Journey) {
  if (j.way === 'rent') return 5
  if (j.way === 'own') return loanPerDay(EV_PRICE_USD[j.model!], TRADE_PERCENT[j.condition!], TRADE_YEARS, SUPPLIER_RATE)
  return loanPerDay(EV_PRICE_USD[j.model!], j.down!, j.years!, BANK_RATE)
}
export const dailyRiel = (j: Journey) => Math.round((dailyUsd(j) * RIEL_PER_USD) / 100) * 100

/** Days to pay before the EV is the driver's. Renting has no end. */
export const totalDays = (j: Journey) => (j.way === 'rent' ? 0 : (j.way === 'own' ? TRADE_YEARS : j.years!) * 365)
