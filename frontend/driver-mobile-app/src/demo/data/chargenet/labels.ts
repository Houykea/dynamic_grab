import type { ChargeStation, VehicleType } from './network'
import type { Driver } from './pricing'
import type { RuleStore } from './rules'
import { activeRule } from './rules'

export type LabelKind = 'partner' | 'roaming' | 'normal' | 'price' | 'link' | 'fits' | 'nofit'
export type Tone = 'green' | 'blue' | 'grey' | 'red'
/** `text` is English (translated by the UI); `vars.price` is filled in for price labels. */
export type Label = { kind: LabelKind; text: string; tone: Tone; price?: number }

export const plugFit = (s: Pick<ChargeStation, 'connectors'>, vt: VehicleType) => s.connectors.some((c) => c.fits.includes(vt))

/** Map pin: at most two labels, partner state + price. Roaming is a separate corner badge. */
export function pinLabels(s: ChargeStation, store: RuleStore, driver: Pick<Driver, 'linked'>): Label[] {
  const rule = activeRule(store, s.id)
  if (!rule) return [{ kind: 'normal', text: 'Normal price', tone: 'grey' }, { kind: 'price', text: '{price}', tone: 'grey', price: s.normalPrice }]
  return [
    { kind: 'partner', text: 'Grab partner', tone: 'green' },
    driver.linked
      ? { kind: 'price', text: '{price}', tone: 'green', price: rule.price }
      : { kind: 'link', text: 'Link to get {price}', tone: 'green', price: rule.price },
  ]
}

/** Station panel: every label that applies. */
export function panelLabels(s: ChargeStation, store: RuleStore, driver: Pick<Driver, 'linked' | 'vehicleType'>): Label[] {
  const out = [...pinLabels(s, store, driver)]
  if (s.network === 'roaming') out.push({ kind: 'roaming', text: 'ROAMING', tone: 'blue' })
  out.push(plugFit(s, driver.vehicleType) ? { kind: 'fits', text: 'Fits your EV', tone: 'green' } : { kind: 'nofit', text: 'No plug for your EV', tone: 'red' })
  return out
}

export const filterStations = (list: ChargeStation[], store: RuleStore, partnersOnly: boolean) =>
  partnersOnly ? list.filter((s) => activeRule(store, s.id) !== null) : list
