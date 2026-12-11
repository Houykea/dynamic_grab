import type { LatLngTuple } from 'leaflet'

/**
 * SAMPLE station data for the prototype (hand-placed in Phnom Penh, not live).
 * Live data (availability, price) would come from UnifyCharge as part of the partnership.
 */
export type Station = {
  id: string
  kind: 'charge' | 'service'
  name: string
  area: string
  pos: LatLngTuple
  hours: string
  // charging only
  free?: number
  total?: number
  plugs?: string[]
  fits?: boolean // has a plug that fits a 2/3-wheeler EV (AC Type 2)
  // service only
  phone?: string
  warranty?: boolean
}

export const STATIONS: Station[] = [
  { id: 'c1', kind: 'charge', name: 'Riverside Sisowath', area: 'Daun Penh', pos: [11.569, 104.9295], hours: 'Open 24h', free: 1, total: 2, plugs: ['Type 2 AC 22 kW'], fits: true },
  { id: 'c2', kind: 'charge', name: 'Aeon Mall 1', area: 'Chamkar Mon', pos: [11.5487, 104.9372], hours: 'Open 24h', free: 3, total: 4, plugs: ['Type 2 AC 7 kW', 'CCS2 120 kW'], fits: true },
  { id: 'c3', kind: 'charge', name: 'Olympic Stadium', area: '7 Makara', pos: [11.559, 104.9115], hours: '6:00–22:00', free: 0, total: 2, plugs: ['CCS2 120 kW', 'GB/T 120 kW'], fits: false },
  { id: 'c4', kind: 'charge', name: 'Toul Kork St 315', area: 'Toul Kork', pos: [11.58, 104.9], hours: 'Open 24h', free: 2, total: 3, plugs: ['Type 2 AC 7 kW', 'CCS2 60 kW'], fits: true },
  { id: 'c5', kind: 'charge', name: 'Koh Pich', area: 'Chamkar Mon', pos: [11.545, 104.94], hours: 'Open 24h', free: 4, total: 4, plugs: ['CCS2 360 kW', 'GB/T 160 kW'], fits: false },
  { id: 's1', kind: 'service', name: 'Grab EV Care', area: 'Toul Kork', pos: [11.576, 104.905], hours: '7:00–21:00', phone: '023 900 100', warranty: true },
  { id: 's2', kind: 'service', name: 'EV Partner Workshop', area: 'BKK', pos: [11.553, 104.923], hours: '8:00–18:00', phone: '023 900 200', warranty: true },
  { id: 's3', kind: 'service', name: 'Battery Check Point', area: 'Chroy Changvar', pos: [11.585, 104.93], hours: '8:00–17:00', phone: '023 900 300', warranty: true },
]

export const HOTLINE = '1800 20 4728' // sample 24/7 EV hotline

export type Layers = { charge: boolean; service: boolean; partners: boolean } // partners = show Grab partner stations only

/** Straight-line distance in km (good enough for "nearest"). */
export function km(a: LatLngTuple, b: LatLngTuple) {
  const R = 6371
  const dLat = ((b[0] - a[0]) * Math.PI) / 180
  const dLng = ((b[1] - a[1]) * Math.PI) / 180
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

export const nearest = (from: LatLngTuple, kind: Station['kind'], n = 3) =>
  STATIONS.filter((s) => s.kind === kind)
    .map((s) => ({ ...s, km: km(from, s.pos) }))
    .sort((a, b) => Number(b.fits !== false) - Number(a.fits !== false) || a.km - b.km)
    .slice(0, n)
