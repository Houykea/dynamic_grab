import type { Network, VehicleType } from './network'
import type { Method } from './points'

/* ---------------- account link (one UnifyCharge account per Grab driver) ---------------- */
export type LinkState = { linkedAccount: string | null; vehicleType: VehicleType | null }
export type LinkAction = { type: 'link'; account: string; vehicleType: VehicleType } | { type: 'unlink' } | { type: 'cancel' }

export const UNLINKED: LinkState = { linkedAccount: null, vehicleType: null }

export function linkReducer(s: LinkState, a: LinkAction): LinkState {
  switch (a.type) {
    case 'link':
      return { linkedAccount: a.account, vehicleType: a.vehicleType } // replaces any earlier account
    case 'unlink':
      return UNLINKED
    case 'cancel':
      return s
  }
}

/* ---------------- charge records (UnifyCharge → Grab, after each session) ---------------- */
export type ChargeRecord = {
  id: string // session ID
  stationId: string
  place: string
  network: Network
  operatorName: string
  time: string
  kwh: number
  kwhOverCap: number
  normalAmount: number
  paid: number
  saved: number
  ruleVersion: number | null
  // Swap and socket uses are paid in Grab (Cash Wallet), not from the UnifyCharge balance
  method?: Method // missing = public plug charging through UnifyCharge
  qty?: number // swaps, or socket hours
}

/** Newest first; a record that arrives twice (webhook retry) is kept once. */
export const addRecord = (list: ChargeRecord[], r: ChargeRecord) => (list.some((x) => x.id === r.id) ? list : [r, ...list])

/** UnifyCharge applies a finished session: balance goes down by what was paid, once per session. */
export function applyRecord<S extends { balance: number; sessions: ChargeRecord[] }>(s: S, r: ChargeRecord): S {
  if (s.sessions.some((x) => x.id === r.id)) return s
  return { ...s, balance: s.balance - r.paid, sessions: addRecord(s.sessions, r) }
}

/** Top up from earnings: Cash Wallet → UnifyCharge balance. Invalid amounts change nothing. */
export function topUpFromCash(cash: number, uc: number, amt: number): { cash: number; uc: number; ok: boolean } {
  const ok = Number.isFinite(amt) && amt > 0 && amt <= cash
  return ok ? { cash: cash - amt, uc: uc + amt, ok } : { cash, uc, ok }
}
