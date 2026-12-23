import { describe, expect, it } from 'vitest'
import { CHARGE_STATIONS } from '../network'
import type { ChargePoint } from '../points'
import { DEFAULT_PROFILE, POINT_DAILY_CAP, SAMPLE_POINTS, coverage, pointFits, pointQuote, profileOf, rejectPoint, reportSpot, stationFits, verifyPoint } from '../points'

const pt = (id: string) => SAMPLE_POINTS.find((p) => p.id === id)!

describe('charge profile from the EV model', () => {
  it('known models get their own profile', () => {
    expect(profileOf('Honda EM1 e:', '2W')).toEqual({ methods: ['swap', 'socket'], swap: 'Honda MPP' })
    expect(profileOf('Yadea G5', '2W').methods).toEqual(['socket'])
  })
  it('unknown or mismatched models fall back to the vehicle type default', () => {
    expect(profileOf('Other EV motorbike', '2W')).toEqual(DEFAULT_PROFILE['2W'])
    expect(profileOf('BYD Dolphin', '2W')).toEqual(DEFAULT_PROFILE['2W']) // car model on a motorbike
    expect(profileOf('Yadea G5', '4W')).toEqual(DEFAULT_PROFILE['4W'])
  })
})

describe('fit: only places that work for this EV', () => {
  const honda = profileOf('Honda EM1 e:', '2W')
  it('swap needs the same swap network', () => {
    expect(pointFits(pt('sw3'), honda)).toBe(true) // Honda cabinet
    expect(pointFits(pt('sw1'), honda)).toBe(false) // ONiON cabinet
    expect(pointFits(pt('sw3'), profileOf('Yadea G5', '2W'))).toBe(false) // no swap at all
  })
  it('socket needs a socket-charging EV', () => {
    expect(pointFits(pt('sk1'), honda)).toBe(true)
    expect(pointFits(pt('sk1'), DEFAULT_PROFILE['4W'])).toBe(false)
  })
  it('public plug stations need a plug-charging EV and a fitting connector', () => {
    const aeon = CHARGE_STATIONS.find((s) => s.id === 'c2')!
    expect(stationFits(aeon, '2W', honda)).toBe(false) // Honda EM1 doesn't plug in
    expect(stationFits(aeon, '3W', profileOf('Bajaj RE E-TEC', '3W'))).toBe(true)
    const kohPich = CHARGE_STATIONS.find((s) => s.id === 'c5')! // car-only connectors
    expect(stationFits(kohPich, '3W', profileOf('Bajaj RE E-TEC', '3W'))).toBe(false)
  })
})

describe('Grab price at swap and socket points', () => {
  it('active EV driver at a verified deal point gets the Grab price', () => {
    const q = pointQuote(pt('sw3'), true, 0, 1)
    expect(q).toMatchObject({ grab: true, normal: 2500, paid: 2100, saved: 400 })
  })
  it('not active, no deal, unverified or over the daily cap pays the normal price', () => {
    expect(pointQuote(pt('sw3'), false, 0, 1).grab).toBe(false)
    expect(pointQuote(pt('sk3'), true, 0, 2)).toMatchObject({ grab: false, paid: 3000, saved: 0 })
    expect(pointQuote(pt('sk4'), true, 0, 1).grab).toBe(false)
    const capped = pointQuote(pt('sw3'), true, POINT_DAILY_CAP.swap, 1)
    expect(capped).toMatchObject({ grab: false, capped: true, saved: 0 })
  })
  it('socket price scales with hours and never saves a negative amount', () => {
    const q = pointQuote(pt('sk1'), true, 0, 3)
    expect(q).toMatchObject({ normal: 3000, paid: 1800, saved: 1200 })
    for (const p of SAMPLE_POINTS) for (const h of [1, 2, 4]) expect(pointQuote(p, true, 0, h).saved).toBeGreaterThanOrEqual(0)
  })
})

describe('managing the list: reports, checks, coverage', () => {
  it('a report adds an unverified point; a second report nearby adds +1', () => {
    let list: ChargePoint[] = []
    list = reportSpot(list, { pos: [11.5, 104.9], method: 'socket', name: '' }, 1)
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ status: 'unverified', source: 'driver-report', reports: 1, grabPrice: null })
    list = reportSpot(list, { pos: [11.5003, 104.9002], method: 'socket', name: 'Same shop' }, 2)
    expect(list).toHaveLength(1)
    expect(list[0].reports).toBe(2)
  })
  it('verify can sign the spot up as a merchant with a Grab price below normal', () => {
    const list = verifyPoint(SAMPLE_POINTS, 'sk4', 1200)
    expect(list.find((p) => p.id === 'sk4')).toMatchObject({ status: 'verified', source: 'merchant', grabPrice: 1200 })
    expect(verifyPoint(SAMPLE_POINTS, 'sk4', 9999).find((p) => p.id === 'sk4')!.grabPrice).toBeNull() // not a discount: ignored
  })
  it('reject removes only unverified spots', () => {
    expect(rejectPoint(SAMPLE_POINTS, 'sk4').some((p) => p.id === 'sk4')).toBe(false)
    expect(rejectPoint(SAMPLE_POINTS, 'sk1')).toHaveLength(SAMPLE_POINTS.length)
  })
  it('coverage counts verified places per area and lists gaps first', () => {
    const rows = coverage(CHARGE_STATIONS, SAMPLE_POINTS)
    const total = (r: (typeof rows)[number]) => r.plug3W + r.swap + r.socket
    for (let i = 1; i < rows.length; i++) expect(total(rows[i - 1])).toBeLessThanOrEqual(total(rows[i]))
    expect(rows.find((r) => r.area === 'Tuol Tumpung')).toMatchObject({ socket: 0 }) // only an unverified report there
  })
})
