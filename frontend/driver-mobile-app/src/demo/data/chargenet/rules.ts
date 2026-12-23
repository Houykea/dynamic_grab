import type { ChargeStation } from './network'

/**
 * Grab price rules. Each partner station's operator sets its own Grab price:
 *  - direct stations in the UnifyCharge CPO Portal (source 'cpo')
 *  - roaming stations in the partner network's own system, pushed to UnifyCharge as an
 *    OCPI 2.2.1 Tariff (source 'ocpi')
 * Every save makes a new version; the previous rule is ended, so history is kept for receipts.
 */
export type RuleSource = 'cpo' | 'ocpi'
export type GrabPriceRule = { stationId: string; price: number; version: number; validFrom: number; endedAt?: number; source: RuleSource }
export type RuleStore = Record<string, GrabPriceRule[]>

export type PriceError = 'required' | 'not-positive' | 'not-lower'
export type PriceCheck = { ok: true } | { ok: false; error: PriceError }

export function validatePrice(price: number | null, normalPrice: number): PriceCheck {
  if (price === null || !Number.isFinite(price)) return { ok: false, error: 'required' }
  if (price <= 0) return { ok: false, error: 'not-positive' }
  if (price >= normalPrice) return { ok: false, error: 'not-lower' }
  return { ok: true }
}

export const activeRule = (store: RuleStore, stationId: string): GrabPriceRule | null =>
  (store[stationId] ?? []).find((r) => r.endedAt === undefined) ?? null

export const isPartner = (store: RuleStore, stationId: string) => activeRule(store, stationId) !== null

const maxVersion = (store: RuleStore, stationId: string) => (store[stationId] ?? []).reduce((m, r) => Math.max(m, r.version), 0)

const closeActive = (list: GrabPriceRule[], now: number) => list.map((r) => (r.endedAt === undefined ? { ...r, endedAt: now } : r))

export function saveRule(store: RuleStore, stationId: string, price: number, now: number, source: RuleSource): RuleStore {
  const list = closeActive(store[stationId] ?? [], now)
  const rule: GrabPriceRule = { stationId, price, version: maxVersion(store, stationId) + 1, validFrom: now, source }
  return { ...store, [stationId]: [...list, rule] }
}

/** Partner deal switched off for this station: the active rule ends, history stays. */
export function endRule(store: RuleStore, stationId: string, now: number): RuleStore {
  if (!store[stationId]) return store
  return { ...store, [stationId]: closeActive(store[stationId], now) }
}

export const discountPct = (price: number, normal: number) => Math.round((1 - price / normal) * 100)

/** The CPO Portal only edits the signed-in operator's own direct (OCPP) stations. */
export const portalStations = (operatorId: string, stations: ChargeStation[]) =>
  stations.filter((s) => s.operatorId === operatorId && s.network === 'direct')

/* ---------------- OCPI 2.2.1 Tariffs (roaming) ---------------- */
// Shape follows the OCPI Tariff object; `grab_group` stands in for the agreed way to
// target the tariff at accounts tagged GRAB_EV (e.g. a tariff linked to a token group).
export type OcpiTariff = {
  country_code: 'KH'
  party_id: string
  id: string
  currency: 'KHR'
  type: 'REGULAR'
  elements: { price_components: { type: 'ENERGY'; price: number; vat?: number; step_size: 1 }[] }[]
  last_updated: string
  grab_group: 'GRAB_EV'
}

export const tariffId = (stationId: string) => 'GRAB-' + stationId.toUpperCase()

export function toOcpiTariff(stationId: string, partyId: string, price: number, now: number): OcpiTariff {
  return {
    country_code: 'KH',
    party_id: partyId,
    id: tariffId(stationId),
    currency: 'KHR',
    type: 'REGULAR',
    elements: [{ price_components: [{ type: 'ENERGY', price, step_size: 1 }] }],
    last_updated: new Date(now).toISOString(),
    grab_group: 'GRAB_EV',
  }
}

export const stationOfTariff = (t: Pick<OcpiTariff, 'id'>) => t.id.replace(/^GRAB-/, '').toLowerCase()

/** UnifyCharge receives PUT /ocpi/2.2.1/tariffs/KH/{party}/{id}: stored like a portal save. */
export function applyOcpiTariff(store: RuleStore, t: OcpiTariff): RuleStore {
  const price = t.elements[0].price_components[0].price
  return saveRule(store, stationOfTariff(t), price, Date.parse(t.last_updated), 'ocpi')
}

/** UnifyCharge receives DELETE for the tariff: partner deal off for that station. */
export const removeOcpiTariff = (store: RuleStore, tariff: string, now: number) => endRule(store, stationOfTariff({ id: tariff }), now)

/** Starting rules: two direct partners (EDC) and one roaming partner (VoltNet). */
export function seedRules(now: number): RuleStore {
  let s: RuleStore = {}
  s = saveRule(s, 'c2', 637.5, now, 'cpo') // Aeon Mall 1, -15%
  s = saveRule(s, 'c4', 675, now, 'cpo') // Toul Kork, -10%
  s = applyOcpiTariff(s, toOcpiTariff('c1', 'VNT', 712.5, now)) // Riverside, -5%, via OCPI
  return s
}
