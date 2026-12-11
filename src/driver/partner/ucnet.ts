import { useSyncExternalStore } from 'react'
import type { OcpiTariff, RuleStore } from './rules'
import { applyOcpiTariff, endRule, removeOcpiTariff, saveRule, seedRules } from './rules'

/**
 * Stand-in for UnifyCharge's backend in the prototype: the Grab price rules and the OCPI
 * messages it received. Kept in localStorage so the operator portal (one tab) and the
 * driver app (another tab) see the same data; a save in one updates the other live.
 */
const KEY = 'uc-net'
const VERSION = 1

export type OcpiMessage = { at: number; method: 'PUT' | 'DELETE'; path: string; body?: OcpiTariff }
type State = { version: number; rules: RuleStore; ocpi: OcpiMessage[] }

const fresh = (): State => ({ version: VERSION, rules: seedRules(Date.now()), ocpi: [] })

function read(): State {
  try {
    const raw = localStorage.getItem(KEY)
    const s = raw ? (JSON.parse(raw) as State) : null
    if (s?.version === VERSION) return s
  } catch {
    /* unreadable: start again */
  }
  return fresh()
}

let state: State = read()
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

function write(next: State) {
  state = next
  localStorage.setItem(KEY, JSON.stringify(next))
  emit()
}

function subscribe(cb: () => void) {
  subs.add(cb)
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return
    state = read()
    emit()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    subs.delete(cb)
    window.removeEventListener('storage', onStorage)
  }
}

export const useUcNet = () => useSyncExternalStore(subscribe, () => state)
export const useRules = () => useUcNet().rules

/* ---------------- actions ---------------- */

/** CPO Portal (direct OCPP station): operator saves its Grab price. */
export const cpoSave = (stationId: string, price: number) => write({ ...state, rules: saveRule(state.rules, stationId, price, Date.now(), 'cpo') })
/** CPO Portal: operator switches the Grab partner deal off for a station. */
export const cpoEnd = (stationId: string) => write({ ...state, rules: endRule(state.rules, stationId, Date.now()) })

/** Roaming network → UnifyCharge: OCPI PUT tariff. */
export function ocpiPut(t: OcpiTariff) {
  const msg: OcpiMessage = { at: Date.now(), method: 'PUT', path: `/ocpi/2.2.1/tariffs/${t.country_code}/${t.party_id}/${t.id}`, body: t }
  write({ ...state, rules: applyOcpiTariff(state.rules, t), ocpi: [msg, ...state.ocpi].slice(0, 6) })
}
/** Roaming network → UnifyCharge: OCPI DELETE tariff (partner deal off). */
export function ocpiDelete(partyId: string, tariff: string) {
  const msg: OcpiMessage = { at: Date.now(), method: 'DELETE', path: `/ocpi/2.2.1/tariffs/KH/${partyId}/${tariff}` }
  write({ ...state, rules: removeOcpiTariff(state.rules, tariff, Date.now()), ocpi: [msg, ...state.ocpi].slice(0, 6) })
}

export const resetUcNet = () => write(fresh())
