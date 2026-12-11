import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import type { ChargeStation, Network, VehicleType } from '../network'
import { CHARGE_STATIONS, NORMAL_PRICE } from '../network'
import type { RuleStore } from '../rules'
import {
  activeRule,
  applyOcpiTariff,
  discountPct,
  endRule,
  isPartner,
  portalStations,
  saveRule,
  toOcpiTariff,
  validatePrice,
} from '../rules'
import { bill, decidePrice } from '../pricing'
import type { Driver } from '../pricing'
import { filterStations, panelLabels, pinLabels, plugFit } from '../labels'
import { UNLINKED, addRecord, linkReducer } from '../link'
import type { ChargeRecord, LinkAction } from '../link'

const RUNS = { numRuns: 200 }
const vt = fc.constantFrom<VehicleType>('2W', '3W', '4W')
const net = fc.constantFrom<Network>('direct', 'roaming')
const stationId = fc.constantFrom('c1', 'c2', 'c3', 'c4', 'c5')
const goodPrice = fc.integer({ min: 1, max: NORMAL_PRICE - 1 })
const driverArb = fc.record({ linked: fc.boolean(), active: fc.boolean(), vehicleType: vt })
const station = (id: string, network: Network = 'direct', fits: VehicleType[] = ['3W']): ChargeStation => ({
  ...CHARGE_STATIONS[0],
  id,
  network,
  connectors: [{ label: 'x', fits }],
})
type Op = { kind: 'save'; id: string; price: number } | { kind: 'end'; id: string }
const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.record({ kind: fc.constant('save' as const), id: stationId, price: goodPrice }),
  fc.record({ kind: fc.constant('end' as const), id: stationId }),
)
const storeArb = fc.array(opArb, { maxLength: 12 }).map((ops) =>
  ops.reduce<RuleStore>((s, o, i) => (o.kind === 'save' ? saveRule(s, o.id, o.price, i, 'cpo') : endRule(s, o.id, i)), {}),
)

// Feature: partner-charging-discount, Property 1
describe('Property 1: one linked account, link and unlink round trip', () => {
  const action: fc.Arbitrary<LinkAction> = fc.oneof(
    fc.record({ type: fc.constant('link' as const), account: fc.string({ minLength: 1 }), vehicleType: vt }),
    fc.constant({ type: 'unlink' as const }),
    fc.constant({ type: 'cancel' as const }),
  )
  it('holds at most one account, unlink always clears', () =>
    fc.assert(
      fc.property(fc.array(action), (as) => {
        const s = as.reduce(linkReducer, UNLINKED)
        expect(typeof s.linkedAccount === 'string' || s.linkedAccount === null).toBe(true)
        expect(linkReducer(s, { type: 'unlink' })).toEqual(UNLINKED)
      }),
      RUNS,
    ))
})

// Feature: partner-charging-discount, Property 2
describe('Property 2: portal shows only own direct stations', () => {
  it('filters by operator and network', () =>
    fc.assert(
      fc.property(fc.constantFrom('op-edc', 'op-sokha', 'op-voltnet'), (op) => {
        const got = portalStations(op, CHARGE_STATIONS)
        expect(got.every((s) => s.operatorId === op && s.network === 'direct')).toBe(true)
        expect(got.length).toBe(CHARGE_STATIONS.filter((s) => s.operatorId === op && s.network === 'direct').length)
      }),
      RUNS,
    ))
})

// Feature: partner-charging-discount, Property 3
describe('Property 3: price validation', () => {
  it('accepts exactly 0 < price < normal', () =>
    fc.assert(
      fc.property(fc.option(fc.double({ min: -2000, max: 2000, noNaN: true }), { nil: null }), fc.integer({ min: 1, max: 2000 }), (p, n) => {
        expect(validatePrice(p, n).ok).toBe(p !== null && p > 0 && p < n)
      }),
      RUNS,
    ))
})

// Feature: partner-charging-discount, Property 4
describe('Property 4: rule versions and ending', () => {
  it('versions increase, at most one active, end removes partner', () =>
    fc.assert(
      fc.property(fc.array(opArb, { maxLength: 15 }), (ops) => {
        let s: RuleStore = {}
        const last: Record<string, number> = {}
        ops.forEach((o, i) => {
          if (o.kind === 'save') {
            s = saveRule(s, o.id, o.price, i, 'cpo')
            const v = activeRule(s, o.id)!.version
            expect(v).toBeGreaterThan(last[o.id] ?? 0)
            last[o.id] = v
          } else {
            s = endRule(s, o.id, i)
            expect(isPartner(s, o.id)).toBe(false)
          }
          for (const id in s) expect(s[id].filter((r) => r.endedAt === undefined).length).toBeLessThanOrEqual(1)
        })
      }),
      RUNS,
    ))
})

// Feature: partner-charging-discount, Property 5
describe('Property 5: OCPI update equals portal save', () => {
  it('same active price and version', () =>
    fc.assert(
      fc.property(storeArb, stationId, goodPrice, (s, id, price) => {
        const now = 1_700_000_000_000
        const a = activeRule(saveRule(s, id, price, now, 'cpo'), id)!
        const b = activeRule(applyOcpiTariff(s, toOcpiTariff(id, 'VNT', price, now)), id)!
        expect([b.price, b.version, b.validFrom]).toEqual([a.price, a.version, a.validFrom])
      }),
      RUNS,
    ))
})

// Feature: partner-charging-discount, Property 6
describe('Property 6: price decision table', () => {
  it('Grab price iff linked, active and partner; network and vehicle never matter', () =>
    fc.assert(
      fc.property(driverArb, storeArb, stationId, net, vt, (d: Driver, s, id, n, v2) => {
        const lock = decidePrice(d, station(id, n), s, 0)
        const rule = activeRule(s, id)
        const want = d.linked && d.active && rule !== null
        expect(lock.grab).toBe(want)
        expect(lock.price).toBe(want ? rule!.price : NORMAL_PRICE)
        const other = decidePrice({ ...d, vehicleType: v2 }, station(id, n === 'direct' ? 'roaming' : 'direct'), s, 0)
        expect(other.price).toBe(lock.price)
      }),
      RUNS,
    ))
})

// Feature: partner-charging-discount, Property 7
describe('Property 7: locked price survives rule changes', () => {
  it('billing uses the lock, not the new rule', () =>
    fc.assert(
      fc.property(storeArb, stationId, goodPrice, fc.double({ min: 0, max: 50, noNaN: true }), (s, id, newPrice, kwh) => {
        const d: Driver = { linked: true, active: true, vehicleType: '3W' }
        const lock = decidePrice(d, station(id), s, 0)
        saveRule(s, id, newPrice, 1, 'cpo') // operator changes price mid-session
        const b = bill(lock, kwh, 0, 1000)
        expect(b.paid).toBe(Math.round(kwh * lock.price))
      }),
      RUNS,
    ))
})

// Feature: partner-charging-discount, Property 8
describe('Property 8: billing invariant', () => {
  it('cap split, rounding and saving', () =>
    fc.assert(
      fc.property(
        fc.boolean(),
        goodPrice,
        fc.double({ min: 0, max: 100, noNaN: true }),
        fc.double({ min: 0, max: 100, noNaN: true }),
        fc.integer({ min: 0, max: 100 }),
        (grab, price, kwh, today, cap) => {
          const lock = { stationId: 'c2', grab, price: grab ? price : NORMAL_PRICE, normalPrice: NORMAL_PRICE, ruleVersion: grab ? 1 : null, lockedAt: 0 }
          const b = bill(lock, kwh, today, cap)
          expect(b.kwhAtGrab).toBeLessThanOrEqual(Math.max(0, cap - today) + 1e-9)
          expect(b.normalAmount).toBe(Math.round(kwh * NORMAL_PRICE))
          expect(b.paid).toBe(Math.round(b.kwhAtGrab * lock.price + (kwh - b.kwhAtGrab) * NORMAL_PRICE))
          expect(b.saved).toBe(b.normalAmount - b.paid)
          expect(b.saved).toBeGreaterThanOrEqual(0)
        },
      ),
      RUNS,
    ))
})

// Feature: partner-charging-discount, Property 9
describe('Property 9: labels follow partner state', () => {
  it('pin ≤ 2 labels, partner/normal/link/roaming correct', () =>
    fc.assert(
      fc.property(storeArb, stationId, net, driverArb, (s, id, n, d) => {
        const st = station(id, n)
        const pin = pinLabels(st, s, d)
        const partner = isPartner(s, id)
        expect(pin.length).toBeLessThanOrEqual(2)
        expect(pin.some((l) => l.kind === 'partner')).toBe(partner)
        if (!partner) expect(pin[0].text).toBe('Normal price')
        if (partner) expect(pin[1].kind).toBe(d.linked ? 'price' : 'link')
        if (partner) expect(pin[1].price).toBe(activeRule(s, id)!.price)
        expect(panelLabels(st, s, d).some((l) => l.kind === 'roaming')).toBe(n === 'roaming')
      }),
      RUNS,
    ))
})

// Feature: partner-charging-discount, Property 10
describe('Property 10: partners-only filter', () => {
  it('on = exactly partners, off = all', () =>
    fc.assert(
      fc.property(storeArb, (s) => {
        expect(filterStations(CHARGE_STATIONS, s, true).map((x) => x.id)).toEqual(CHARGE_STATIONS.filter((x) => isPartner(s, x.id)).map((x) => x.id))
        expect(filterStations(CHARGE_STATIONS, s, false)).toEqual(CHARGE_STATIONS)
      }),
      RUNS,
    ))
})

// Feature: partner-charging-discount, Property 11
describe('Property 11: plug fit', () => {
  it('fit iff a connector lists the vehicle type', () =>
    fc.assert(
      fc.property(fc.subarray<VehicleType>(['2W', '3W', '4W']), vt, (fits, v) => {
        const st = station('c2', 'direct', fits)
        expect(plugFit(st, v)).toBe(fits.includes(v))
        const kinds = panelLabels(st, {}, { linked: true, vehicleType: v }).map((l) => l.kind)
        expect(kinds.includes(fits.includes(v) ? 'fits' : 'nofit')).toBe(true)
      }),
      RUNS,
    ))
})

// Feature: partner-charging-discount, Property 13
describe('Property 13: charge records are idempotent', () => {
  it('one record per session ID', () =>
    fc.assert(
      fc.property(fc.array(fc.constantFrom('S-1', 'S-2', 'S-3', 'S-4'), { maxLength: 20 }), (ids) => {
        const rec = (id: string): ChargeRecord => ({ id, stationId: 'c2', place: 'x', network: 'direct', operatorName: 'EDC', time: '', kwh: 1, kwhOverCap: 0, normalAmount: 750, paid: 638, saved: 112, ruleVersion: 1 })
        const list = ids.reduce((l, id) => addRecord(l, rec(id)), [] as ChargeRecord[])
        expect(list.length).toBe(new Set(ids).size)
      }),
      RUNS,
    ))
})

describe('examples', () => {
  it('discount percent and OCPI tariff shape', () => {
    expect(discountPct(637.5, 750)).toBe(15)
    expect(discountPct(675, 750)).toBe(10)
    const t = toOcpiTariff('c1', 'VNT', 712.5, 0)
    expect(t).toMatchObject({ country_code: 'KH', party_id: 'VNT', id: 'GRAB-C1', currency: 'KHR' })
    expect(t.elements[0].price_components[0]).toEqual({ type: 'ENERGY', price: 712.5, step_size: 1 })
  })
  it('10 kWh at Aeon: ៛6,375 paid, ៛1,125 saved', () => {
    const s = saveRule({}, 'c2', 637.5, 0, 'cpo')
    const b = bill(decidePrice({ linked: true, active: true, vehicleType: '3W' }, CHARGE_STATIONS[0], s, 0), 10, 0, 20)
    expect([b.paid, b.saved]).toEqual([6375, 1125])
  })
  it('kWh above the daily cap is at the normal price', () => {
    const s = saveRule({}, 'c2', 637.5, 0, 'cpo')
    const b = bill(decidePrice({ linked: true, active: true, vehicleType: '2W' }, CHARGE_STATIONS[0], s, 0), 3, 5, 6)
    expect(b.kwhAtGrab).toBe(1)
    expect(b.kwhOverCap).toBe(2)
    expect(b.paid).toBe(Math.round(637.5 + 2 * 750))
  })
})

import { applyRecord, topUpFromCash } from '../link'

// Feature: partner-charging-discount, Property 12
describe('Property 12: balance deduction', () => {
  it('balance after = before - paid, applied once', () =>
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e6 }), fc.integer({ min: 0, max: 1e5 }), (bal, paid) => {
        const r: ChargeRecord = { id: 'S-9', stationId: 'c2', place: 'x', network: 'direct', operatorName: 'EDC', time: '', kwh: 1, kwhOverCap: 0, normalAmount: paid, paid, saved: 0, ruleVersion: null }
        const once = applyRecord({ balance: bal, sessions: [] }, r)
        expect(once.balance).toBe(bal - paid)
        expect(applyRecord(once, r)).toBe(once)
      }),
      RUNS,
    ))
})

// Feature: partner-charging-discount, Property 14
describe('Property 14: top-up conserves money', () => {
  it('cash + uc unchanged; invalid amounts rejected', () =>
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e6 }), fc.integer({ min: 0, max: 1e6 }), fc.integer({ min: -10, max: 1e6 }), (cash, uc, amt) => {
        const r = topUpFromCash(cash, uc, amt)
        expect(r.cash + r.uc).toBe(cash + uc)
        expect(r.ok).toBe(amt > 0 && amt <= cash)
        if (r.ok) expect(r.uc).toBe(uc + amt)
      }),
      RUNS,
    ))
})
