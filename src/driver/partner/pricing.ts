import type { ChargeStation, VehicleType } from './network'
import type { ChargeProfile } from './points'
import type { RuleStore } from './rules'
import { activeRule } from './rules'

/** `profile` (how the EV charges) only changes which places fit; it never changes the price rule. */
export type Driver = { linked: boolean; active: boolean; vehicleType: VehicleType; profile?: ChargeProfile }

/** Price fixed when charging starts; later rule changes don't touch this session. */
export type LockedPrice = {
  stationId: string
  grab: boolean
  price: number
  normalPrice: number
  ruleVersion: number | null
  lockedAt: number
}

/**
 * The only discount rule: linked + active Grab EV driver AND partner station → that station's Grab price.
 * Network (direct or roaming) and vehicle type (2W, 3W, 4W) are deliberately not inputs.
 */
export function decidePrice(driver: Driver, station: Pick<ChargeStation, 'id' | 'normalPrice'>, store: RuleStore, now: number): LockedPrice {
  const rule = driver.linked && driver.active ? activeRule(store, station.id) : null
  return {
    stationId: station.id,
    grab: rule !== null,
    price: rule ? rule.price : station.normalPrice,
    normalPrice: station.normalPrice,
    ruleVersion: rule ? rule.version : null,
    lockedAt: now,
  }
}

export type Bill = { kwh: number; kwhAtGrab: number; kwhOverCap: number; normalAmount: number; paid: number; saved: number }

/** kWh above the driver's daily cap is billed at the normal price. Amounts in whole riel. */
export function bill(lock: LockedPrice, kwh: number, kwhToday: number, cap: number): Bill {
  const k = Math.max(0, kwh)
  const room = Math.max(0, cap - Math.max(0, kwhToday))
  const kwhAtGrab = lock.grab ? Math.min(k, room) : 0
  const kwhOverCap = lock.grab ? k - kwhAtGrab : 0
  const normalAmount = Math.round(k * lock.normalPrice)
  const paid = Math.min(normalAmount, Math.round(kwhAtGrab * lock.price + (k - kwhAtGrab) * lock.normalPrice))
  return { kwh: k, kwhAtGrab, kwhOverCap, normalAmount, paid, saved: Math.max(0, normalAmount - paid) }
}
