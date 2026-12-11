// The two ways to get an EV: rent from a company, or a loan from a bank. The driver deals with the partner directly.
// All figures are sample values: replace them with partner data.
import { RIEL_PER_USD } from './ev'

export type Way = 'rent' | 'loan'
/** 'mine' = the driver registered an EV they already had */
export type Plan = Way | 'mine'

export const PLANS: Record<Plan, [name: string, detail: string]> = {
  rent: ['Renting', 'From a rental partner'],
  loan: ['EV loan', 'From a bank or microfinance partner'],
  mine: ['My own EV', 'Registered to me'],
}

export type Stage = 'driving' | 'owned'

export type Journey = {
  way: Way
  stage: Stage
  daysPaid: number
  owed?: number // riel still unpaid
  lateDays?: number // days in a row with money owed
  model?: string
  down?: number // loan down payment, %
  years?: number // loan length
}

export const LATE_DAYS_BEFORE_CALL = 3
export const needsCall = (j: Journey | null) => (j?.lateDays ?? 0) > LATE_DAYS_BEFORE_CALL

/** Money taken off what is owed. The plan ends once every day is paid and nothing is owed. */
export function settle(j: Journey, owed: number, daysPaid = j.daysPaid): Journey {
  const total = totalDays(j)
  const done = total > 0 && daysPaid >= total && owed === 0
  return { ...j, daysPaid, owed, lateDays: owed ? j.lateDays : 0, stage: done ? 'owned' : j.stage }
}

export const PLAN_MODELS = ['Bajaj RE E-TEC', 'Piaggio Ape E-City']
export const EV_PRICE_USD: Record<string, number> = { 'Bajaj RE E-TEC': 4200, 'Piaggio Ape E-City': 4800 }

/** Every driver keeps at least this much in the Credit Wallet to receive bookings. */
export const MIN_WALLET = 40000
export const BANK_RATE = 0.075 // rate the bank offers, within 5–10%

/** Average cost per day of a monthly-repaid loan. */
export function loanPerDay(price: number, downPercent: number, years: number, yearlyRate: number) {
  const amount = price * (1 - downPercent / 100)
  const r = yearlyRate / 12
  const monthly = (amount * r) / (1 - (1 + r) ** -(years * 12))
  return (monthly * 12) / 365
}

export function dailyUsd(j: Journey) {
  if (j.way === 'rent') return 5
  return loanPerDay(EV_PRICE_USD[j.model!], j.down!, j.years!, BANK_RATE)
}
export const dailyRiel = (j: Journey) => Math.round((dailyUsd(j) * RIEL_PER_USD) / 100) * 100

/** Days to pay before the EV is the driver's. Renting has no end. */
export const totalDays = (j: Journey) => (j.way === 'rent' ? 0 : j.years! * 365)
