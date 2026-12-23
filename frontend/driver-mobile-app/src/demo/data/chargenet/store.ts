// Houykea's list of swap cabinets, wall sockets and driver reports. Made up, like the rest of src/demo:
// it lives in this phone's memory and starts again on the next visit.
import { useSyncExternalStore } from 'react'
import type { LatLngTuple } from '@/data/geo'
import { SAMPLE_POINTS, reportSpot, type ChargePoint } from './points'

let points: ChargePoint[] = SAMPLE_POINTS
const subs = new Set<() => void>()
const subscribe = (cb: () => void) => {
  subs.add(cb)
  return () => void subs.delete(cb)
}

export const usePoints = () => useSyncExternalStore(subscribe, () => points, () => points)

export function reportPoint(r: { pos: LatLngTuple; method: 'swap' | 'socket'; name: string }) {
  points = reportSpot(points, r, Date.now())
  subs.forEach((f) => f())
}
