import type { LatLngTuple } from '@/data/geo'

export type Ride = {
  id: string
  passenger: string
  rating: number
  pickup: { name: string; pos: LatLngTuple }
  dropoff: { name: string; pos: LatLngTuple }
  km: number
  mins: number
  pay: 'Cash' | 'Digital pay'
  // Money for this trip, in riel. Energy is an estimate: LPG about ៛160/km, charging about ៛45/km.
  // EV extra = lpg - charge (kept consistent with ev.ts: about ៛300).
  fare: number
  commission: number
  lpg: number
  charge: number
}

export const DRIVER_START: LatLngTuple = [11.5705, 104.9215]

// Ride requests, one after another; each pickup is near the previous drop-off.
export const RIDES: Ride[] = [
  {
    id: 'r1',
    passenger: 'Sophea',
    rating: 4.9,
    pickup: { name: 'Wat Phnom', pos: [11.5763, 104.9231] },
    dropoff: { name: 'Independence Monument', pos: [11.5564, 104.9282] },
    km: 2.4,
    mins: 9,
    pay: 'Digital pay',
    fare: 12000,
    commission: 1200,
    lpg: 380,
    charge: 110,
  },
  {
    id: 'r2',
    passenger: 'Vanna',
    rating: 4.8,
    pickup: { name: 'Wat Langka', pos: [11.5541, 104.9301] },
    dropoff: { name: 'Russian Market', pos: [11.5385, 104.9175] },
    km: 2.9,
    mins: 11,
    pay: 'Cash',
    fare: 14000,
    commission: 1400,
    lpg: 460,
    charge: 130,
  },
  {
    id: 'r3',
    passenger: 'Kanha',
    rating: 5.0,
    pickup: { name: 'Russian Market', pos: [11.5393, 104.9186] },
    dropoff: { name: 'Aeon Mall', pos: [11.5487, 104.9372] },
    km: 3.1,
    mins: 12,
    pay: 'Digital pay',
    fare: 15000,
    commission: 1500,
    lpg: 500,
    charge: 140,
  },
]

export const keptLPG = (r: Ride) => r.fare - r.commission - r.lpg
export const keptEV = (r: Ride) => r.fare - r.commission - r.charge

/** One completed trip, as shown in History. */
export type DoneTrip = { time: string; place: string; amt: number; tags: string[] }

/**
 * Road route between two points from the public OSRM server (free, no key; light use only).
 * Falls back to a gentle two-segment line if the request fails or is offline.
 */
export async function fetchRoute(a: LatLngTuple, b: LatLngTuple, signal?: AbortSignal): Promise<LatLngTuple[]> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson`
    const res = await fetch(url, { signal })
    if (!res.ok) throw new Error(String(res.status))
    const j = await res.json()
    const coords: [number, number][] = j.routes?.[0]?.geometry?.coordinates
    if (!coords?.length) throw new Error('no route')
    return [a, ...coords.map(([lng, lat]) => [lat, lng] as LatLngTuple), b]
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    return [a, [a[0], b[1]], b] // L-shaped fallback, reads like streets
  }
}

export const nowTime = () =>
  new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

export const FIRST_TRIPS: DoneTrip[] = [
  { time: '11:19 AM', place: 'Sen Sok market → Toul Kork', amt: 2921, tags: ['Digital pay', 'Promo'] },
  { time: '10:57 AM', place: 'Street 504 → Chroy Changvar', amt: 2921, tags: ['Digital pay'] },
]

export type Txn = [name: string, date: string, amount: string]
export const FIRST_TXNS: Txn[] = [
  ['Credit top-up', '8 May · 09:12', '+៛20,000'],
  ['Trip earnings', '8 May · 11:19', '+៛2,921'],
  ['Trip earnings', '8 May · 10:57', '+៛2,921'],
  ['Commission', '7 May · 18:40', '-៛1,200'],
  ['Credit top-up', '5 May · 08:03', '+៛10,000'],
]
