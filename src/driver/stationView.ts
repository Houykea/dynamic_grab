import type { LatLngTuple } from 'leaflet'
import type { Station } from './stations'
import { km } from './stations'
import { rate } from './chargeData'
import type { ChargeStation } from './partner/network'
import { CHARGE_STATIONS } from './partner/network'
import type { Driver } from './partner/pricing'
import { pinLabels } from './partner/labels'
import type { RuleStore } from './partner/rules'
import { discountPct } from './partner/rules'
import type { ChargePoint, ChargeProfile } from './partner/points'
import { DEFAULT_PROFILE, pointDiscountPct, pointFits, stationFits } from './partner/points'
import type { MapPin } from './LiveMap'

export type AnyStation = ChargeStation | ChargePoint | Station
export const isCharge = (s: AnyStation): s is ChargeStation => 'connectors' in s
export const isPoint = (s: AnyStation): s is ChargePoint => s.kind === 'point'

/** How the driver's EV charges; the vehicle type default when the model is unknown. */
export const profileOfDriver = (d: Driver): ChargeProfile => d.profile ?? DEFAULT_PROFILE[d.vehicleType]

/** Public plug station or swap/socket point: can the driver's EV charge here? */
export const fitsDriver = (s: ChargeStation | ChargePoint, d: Driver) =>
  isPoint(s) ? pointFits(s, profileOfDriver(d)) : stationFits(s, d.vehicleType, profileOfDriver(d))

/** Map pins for charging stations: partner state + the station's own price (≤ 2 labels). */
export function chargePin(s: ChargeStation, rules: RuleStore, driver: Driver): MapPin {
  const [state, price] = pinLabels(s, rules, driver)
  const partner = state.kind === 'partner'
  const text = price.kind === 'link' ? '-' + discountPct(price.price!, s.normalPrice) + '%' : rate(price.price!)
  return {
    id: s.id,
    pos: s.pos,
    kind: 'charge' as const,
    partner,
    roaming: s.network === 'roaming',
    dim: !fitsDriver(s, driver),
    text,
    title: `${s.name}, ${partner ? 'Grab partner' : 'normal price'}, ${text}${s.network === 'roaming' ? ', roaming' : ''}`,
  }
}

/** Swap cabinet or socket point: Grab price shown when the driver can get it (no UnifyCharge link needed). */
export function pointPin(p: ChargePoint, driver: Driver): MapPin {
  const grab = p.grabPrice !== null && p.status === 'verified'
  const text = p.status === 'unverified' ? '?' : grab ? (driver.active ? rate(p.grabPrice!) : '-' + pointDiscountPct(p) + '%') : rate(p.normalPrice)
  return {
    id: p.id,
    pos: p.pos,
    kind: p.method,
    partner: grab,
    unverified: p.status === 'unverified',
    dim: !fitsDriver(p, driver),
    text,
    title: `${p.name}, ${p.method === 'swap' ? 'battery swap' : 'wall socket'}, ${p.status === 'unverified' ? 'not checked by Grab' : grab ? 'Grab price ' + text : 'normal price ' + text}`,
  }
}

export type Near = { s: ChargeStation | ChargePoint; km: number; fits: boolean }

/** Closest charging places of every kind (plug, swap, socket); ones that fit the driver's EV first. */
export const nearestCharge = (from: LatLngTuple, driver: Driver, n = 3, points: ChargePoint[] = []): Near[] =>
  [...CHARGE_STATIONS, ...points]
    .map((s) => ({ s, km: km(from, s.pos), fits: fitsDriver(s, driver) }))
    .sort((a, b) => Number(b.fits) - Number(a.fits) || a.km - b.km)
    .slice(0, n)
