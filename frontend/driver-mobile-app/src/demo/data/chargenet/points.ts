import type { LatLngTuple } from '@/data/geo'
import type { ChargeStation, VehicleType } from './network'
import { plugFit } from './labels'

/**
 * 2W and 3W charging outside the public plug network. SAMPLE data, not live.
 *
 * Public UnifyCharge stations are built for cars (Type 2 / CCS2 / GB/T). Most electric motorbikes
 * and many tuk-tuks charge another way:
 *  - swap   = battery-swap cabinet. A pack only fits cabinets of the same swap network.
 *  - socket = 220V wall socket with the vehicle's own charger (Grab hubs, partner shops, home).
 *
 * Grab keeps one list of these points (swap partners, Grab hubs, partner shops, driver reports).
 * The driver's EV model sets its charge profile, and the profile decides which points fit.
 * These points are paid in the Grab app (Cash Wallet), so no UnifyCharge link is needed.
 */
export type Method = 'plug' | 'swap' | 'socket'
export type SwapNet = 'ONiON' | 'Honda MPP'
export type ChargeProfile = { methods: Method[]; swap?: SwapNet }

/** Illustrative: check each model's real battery and plug before launch. */
export const PROFILE_BY_MODEL: Record<string, ChargeProfile> = {
  'Honda EM1 e:': { methods: ['swap', 'socket'], swap: 'Honda MPP' },
  'Yadea G5': { methods: ['socket'] },
  'VinFast Evo200': { methods: ['socket'] },
  'Bajaj RE E-TEC': { methods: ['plug', 'socket'] },
  'Piaggio Ape E-City': { methods: ['socket'] },
  'ONiON e-tuk-tuk': { methods: ['swap'], swap: 'ONiON' },
  'BYD Dolphin': { methods: ['plug'] },
  'BYD Atto 3': { methods: ['plug'] },
}
/** Used when the model is unknown ("Other EV …"). */
export const DEFAULT_PROFILE: Record<VehicleType, ChargeProfile> = {
  '2W': { methods: ['socket', 'plug'] },
  '3W': { methods: ['plug', 'socket'] },
  '4W': { methods: ['plug'] },
}
export const profileOf = (model: string, vt: VehicleType): ChargeProfile => {
  const p = PROFILE_BY_MODEL[model]
  if (!p) return DEFAULT_PROFILE[vt]
  // The model must match the vehicle type (a car model on a motorbike profile is a data error)
  const carProfile = p.methods.every((m) => m === 'plug')
  return (vt === '4W') === carProfile ? p : DEFAULT_PROFILE[vt]
}

export type PointSource = 'swap-partner' | 'grab-hub' | 'merchant' | 'driver-report'
export type PointStatus = 'verified' | 'unverified'

export type ChargePoint = {
  id: string
  kind: 'point'
  method: 'swap' | 'socket'
  name: string
  area: string
  pos: LatLngTuple
  hours: string
  source: PointSource
  operator: string
  swapNet?: SwapNet // swap only
  ready: number // swap: charged packs ready · socket: free sockets
  total: number
  normalPrice: number // KHR per swap, or per hour at a socket
  grabPrice: number | null // Grab deal price; null = no deal
  status: PointStatus
  reports?: number // driver reports for this spot
}

export const UNIT: Record<ChargePoint['method'], string> = { swap: 'swap', socket: 'hour' }

/** Grab price at most this many times per driver per day (per method). Sample values. */
export const POINT_DAILY_CAP: Record<ChargePoint['method'], number> = { swap: 3, socket: 2 }
/** One demo use: socket hours per vehicle type; swap = one pack. */
export const SOCKET_HOURS: Record<VehicleType, number> = { '2W': 2, '3W': 3, '4W': 0 }
/** kWh in one pack or socket session (sample), shown on records. */
export const PACK_KWH: Record<SwapNet, number> = { ONiON: 4, 'Honda MPP': 1.3 }
export const SOCKET_KW = 0.8

export const SAMPLE_POINTS: ChargePoint[] = [
  { id: 'sw1', kind: 'point', method: 'swap', name: 'ONiON swap · Toul Kork Market', area: 'Toul Kork', pos: [11.5765, 104.8985], hours: 'Open 24h', source: 'swap-partner', operator: 'ONiON', swapNet: 'ONiON', ready: 6, total: 10, normalPrice: 6000, grabPrice: 5100, status: 'verified' },
  { id: 'sw2', kind: 'point', method: 'swap', name: 'ONiON swap · Russian Blvd', area: '7 Makara', pos: [11.5565, 104.9035], hours: '5:00–23:00', source: 'swap-partner', operator: 'ONiON', swapNet: 'ONiON', ready: 2, total: 8, normalPrice: 6000, grabPrice: 5100, status: 'verified' },
  { id: 'sw3', kind: 'point', method: 'swap', name: 'Honda pack swap · Aeon Mall 1', area: 'Chamkar Mon', pos: [11.5502, 104.9348], hours: '8:00–22:00', source: 'swap-partner', operator: 'Honda MPP', swapNet: 'Honda MPP', ready: 5, total: 12, normalPrice: 2500, grabPrice: 2100, status: 'verified' },
  { id: 'sw4', kind: 'point', method: 'swap', name: 'Honda pack swap · BKK1', area: 'BKK', pos: [11.5535, 104.9262], hours: '7:00–21:00', source: 'swap-partner', operator: 'Honda MPP', swapNet: 'Honda MPP', ready: 0, total: 8, normalPrice: 2500, grabPrice: 2100, status: 'verified' },
  { id: 'sk1', kind: 'point', method: 'socket', name: 'Grab EV Hub · Toul Kork', area: 'Toul Kork', pos: [11.5785, 104.9032], hours: '6:00–22:00', source: 'grab-hub', operator: 'Grab', ready: 7, total: 12, normalPrice: 1000, grabPrice: 600, status: 'verified' },
  { id: 'sk2', kind: 'point', method: 'socket', name: 'Sok Café · Kampuchea Krom', area: '7 Makara', pos: [11.5672, 104.9118], hours: '6:30–21:00', source: 'merchant', operator: 'Sok Café', ready: 2, total: 3, normalPrice: 1500, grabPrice: 1200, status: 'verified' },
  { id: 'sk3', kind: 'point', method: 'socket', name: 'Dara Phone Shop', area: 'Chroy Changvar', pos: [11.5832, 104.9268], hours: '8:00–20:00', source: 'merchant', operator: 'Dara Phone Shop', ready: 1, total: 2, normalPrice: 1500, grabPrice: null, status: 'verified' },
  { id: 'sk4', kind: 'point', method: 'socket', name: 'Garage on St 271', area: 'Tuol Tumpung', pos: [11.5462, 104.9055], hours: 'Unknown', source: 'driver-report', operator: 'Unknown', ready: 1, total: 1, normalPrice: 1500, grabPrice: null, status: 'unverified', reports: 2 },
]

/* ---------------- fit ---------------- */

/** Does this swap or socket point work for the driver's EV? */
export const pointFits = (p: Pick<ChargePoint, 'method' | 'swapNet'>, prof: ChargeProfile) =>
  p.method === 'swap' ? prof.methods.includes('swap') && p.swapNet === prof.swap : prof.methods.includes('socket')

/** Public plug station: needs a plug-charging EV AND a connector for its type. */
export const stationFits = (s: Pick<ChargeStation, 'connectors'>, vt: VehicleType, prof: ChargeProfile) => prof.methods.includes('plug') && plugFit(s, vt)

/* ---------------- price ---------------- */

/** Grab price only for an active Grab EV driver at a verified point with a Grab deal, up to the daily cap. */
export function pointQuote(p: ChargePoint, active: boolean, usesToday: number, qty: number) {
  const deal = active && p.status === 'verified' && p.grabPrice !== null && usesToday < POINT_DAILY_CAP[p.method]
  const unit = deal ? p.grabPrice! : p.normalPrice
  const normal = Math.round(p.normalPrice * qty)
  const paid = Math.min(normal, Math.round(unit * qty))
  return { grab: deal, unit, normal, paid, saved: normal - paid, capped: active && p.grabPrice !== null && !deal && p.status === 'verified' }
}

export const pointDiscountPct = (p: ChargePoint) => (p.grabPrice === null ? 0 : Math.round((1 - p.grabPrice / p.normalPrice) * 100))

/** How the discount reaches the driver, per source. */
export const CHANNEL: Record<PointSource, string> = {
  'swap-partner': 'Grab contract price per swap, paid in Grab',
  'grab-hub': 'Grab hub price, paid in Grab',
  merchant: 'Grab merchant price, pay by Grab QR',
  'driver-report': 'No Grab price until Grab checks this spot',
}

/* ---------------- managing the list (Grab ops) ---------------- */

let seq = 0
/** A driver reports a charging spot: a new unverified point (or +1 report on a very close one). */
export function reportSpot(list: ChargePoint[], r: { pos: LatLngTuple; method: 'swap' | 'socket'; name: string }, now: number): ChargePoint[] {
  const near = list.find((p) => p.status === 'unverified' && p.method === r.method && Math.abs(p.pos[0] - r.pos[0]) < 0.0008 && Math.abs(p.pos[1] - r.pos[1]) < 0.0008)
  if (near) return list.map((p) => (p === near ? { ...p, reports: (p.reports ?? 1) + 1 } : p))
  const id = 'rp' + now.toString(36) + (seq++).toString(36)
  const name = r.name.trim() || (r.method === 'swap' ? 'Reported swap spot' : 'Reported socket spot')
  return [
    ...list,
    { id, kind: 'point', method: r.method, name, area: 'Reported', pos: r.pos, hours: 'Unknown', source: 'driver-report', operator: 'Unknown', ready: 1, total: 1, normalPrice: 1500, grabPrice: null, status: 'unverified', reports: 1 },
  ]
}

/** Grab checked the spot. Optionally sign it up as a Grab merchant with a Grab price. */
export function verifyPoint(list: ChargePoint[], id: string, merchantPrice?: number): ChargePoint[] {
  return list.map((p) => {
    if (p.id !== id) return p
    const v: ChargePoint = { ...p, status: 'verified' }
    if (merchantPrice !== undefined && merchantPrice > 0 && merchantPrice < p.normalPrice) return { ...v, source: 'merchant', operator: p.name, grabPrice: merchantPrice }
    return v
  })
}

export const rejectPoint = (list: ChargePoint[], id: string) => list.filter((p) => !(p.id === id && p.status === 'unverified'))

/* ---------------- coverage (where 2W/3W drivers can charge) ---------------- */

export type CoverageRow = { area: string; plug3W: number; swap: number; socket: number }

/** Verified places per area that a 2W or 3W can use, by method. Zero = a gap Grab should fill. */
export function coverage(stations: ChargeStation[], points: ChargePoint[]): CoverageRow[] {
  const rows = new Map<string, CoverageRow>()
  const row = (area: string) => rows.get(area) ?? rows.set(area, { area, plug3W: 0, swap: 0, socket: 0 }).get(area)!
  for (const s of stations) {
    const r = row(s.area)
    if (plugFit(s, '3W')) r.plug3W++
  }
  for (const p of points) {
    const r = row(p.area) // an area with only unchecked driver reports still shows, as a gap to check
    if (p.status === 'verified') r[p.method]++
  }
  return [...rows.values()].sort((a, b) => a.plug3W + a.swap + a.socket - (b.plug3W + b.swap + b.socket) || a.area.localeCompare(b.area))
}
