import { riel } from './types'
import type { ChargeRecord } from './partner/link'
import type { RuleStore } from './partner/rules'
import { activeRule, discountPct } from './partner/rules'
import { CHARGE_STATIONS, NORMAL_PRICE } from './partner/network'

// ---- UnifyCharge account link (Grab partner prices at the charger) ----
// There is no single Grab price: each partner station's operator sets its own (see partner/rules.ts).

// The two IDs that get tied together when the driver links
export const GRAB_DRIVER_ID = 'D-1042'
export const UC_ACCOUNT_ID = 'U-5521'
export const UC_PHONE = '+855 12 345 678'
export const UC_PHONE_MASKED = '+855 12 *** 678'

export const UC_PRICE = NORMAL_PRICE // normal UnifyCharge price, for "instead of" copy

/** Each finished session, as UnifyCharge reports it to Grab. */
export type ChargeSession = ChargeRecord

export type ChargeState = {
  linked: boolean
  balance: number // UnifyCharge balance (lives at UnifyCharge, not in Grab)
  sessions: ChargeSession[]
}

export const initialCharge: ChargeState = { linked: false, balance: 4000, sessions: [] }

/** Price per kWh, e.g. "៛637.5" */
export const rate = (n: number) => '៛' + (Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(1))

export const totalSaved = (c: ChargeState) => c.sessions.reduce((s, x) => s + x.saved, 0)
export const savedLabel = (c: ChargeState) => riel(totalSaved(c))
export const kwhToday = (c: ChargeState) => c.sessions.filter((x) => !x.method || x.method === 'plug').reduce((s, x) => s + x.kwh, 0) // UnifyCharge cap; all demo sessions are today

/** Biggest discount any partner station gives right now, e.g. 15 (for "up to 15% off"). */
export function bestDiscount(rules: RuleStore) {
  return CHARGE_STATIONS.reduce((m, s) => {
    const r = activeRule(rules, s.id)
    return r ? Math.max(m, discountPct(r.price, s.normalPrice)) : m
  }, 0)
}
export const partnerCount = (rules: RuleStore) => CHARGE_STATIONS.filter((s) => activeRule(rules, s.id)).length
