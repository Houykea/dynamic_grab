import { useSyncExternalStore } from 'react'
import type { LatLngTuple } from 'leaflet'
import type { ChargePoint } from './points'
import { SAMPLE_POINTS, rejectPoint, reportSpot, verifyPoint } from './points'

/**
 * Stand-in for Grab's charging-point list in the prototype: swap cabinets, Grab hubs, partner
 * shops and driver reports, plus each paid use (for Grab's discount cost). Kept in localStorage
 * so the Grab ops page (one tab) and the driver app (another tab) stay in sync, like ucnet.ts.
 */
const KEY = 'grab-points'
const VERSION = 1

export type PointUse = { at: number; pointId: string; method: ChargePoint['method']; source: ChargePoint['source']; paid: number; saved: number }
type State = { version: number; points: ChargePoint[]; uses: PointUse[] }

const fresh = (): State => ({ version: VERSION, points: SAMPLE_POINTS, uses: [] })

function read(): State {
  try {
    const raw = localStorage.getItem(KEY)
    const s = raw ? (JSON.parse(raw) as State) : null
    if (s?.version === VERSION) return s
  } catch {
    /* unreadable: start again */
  }
  return fresh()
}

let state: State = read()
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

function write(next: State) {
  state = next
  localStorage.setItem(KEY, JSON.stringify(next))
  emit()
}

function subscribe(cb: () => void) {
  subs.add(cb)
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return
    state = read()
    emit()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    subs.delete(cb)
    window.removeEventListener('storage', onStorage)
  }
}

export const usePointsState = () => useSyncExternalStore(subscribe, () => state)
export const usePoints = () => usePointsState().points
export const pointById = (id: string) => state.points.find((p) => p.id === id)

/* ---------------- actions ---------------- */

export const reportPoint = (r: { pos: LatLngTuple; method: 'swap' | 'socket'; name: string }) => write({ ...state, points: reportSpot(state.points, r, Date.now()) })
export const verify = (id: string, merchantPrice?: number) => write({ ...state, points: verifyPoint(state.points, id, merchantPrice) })
export const reject = (id: string) => write({ ...state, points: rejectPoint(state.points, id) })
export const logUse = (u: Omit<PointUse, 'at'>) => write({ ...state, uses: [{ ...u, at: Date.now() }, ...state.uses].slice(0, 200) })
export const resetPoints = () => write(fresh())
