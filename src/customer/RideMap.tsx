import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import type { LatLngTuple } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { fetchRoute } from '../driver/rides'

// The demo trip: Aeon Mall 1 → Russian Market, Phnom Penh
const PICKUP: LatLngTuple = [11.5487, 104.9332]
const DROPOFF: LatLngTuple = [11.5409, 104.9176]

const pin = (kind: 'pickup' | 'dropoff') =>
  L.divIcon({ className: 'c-pin ' + kind, html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] })

const vehicleIcon = (src: string | null, emoji: string) =>
  L.divIcon({
    className: 'c-car',
    html: src ? `<img src="${src}" alt="" onerror="this.replaceWith(document.createTextNode('${emoji}'))">` : emoji,
    iconSize: [52, 52],
    iconAnchor: [26, 40],
  })

/**
 * Real map of Phnom Penh (OpenStreetMap, same tiles and look as the driver map) with the road route
 * between pickup and drop-off. When `progress` is given (0–1) the vehicle drives along the route.
 * `bottomPad` keeps the route clear of the sheet that covers the bottom of the map.
 */
export default function RideMap({
  topPad = 120,
  bottomPad,
  progress,
  vehicle,
}: {
  topPad?: number
  bottomPad: number
  progress?: number
  vehicle?: { src: string | null; emoji: string }
}) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const car = useRef<L.Marker | null>(null)
  const [route, setRoute] = useState<LatLngTuple[] | null>(null)

  // ---- map, once ----
  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, { zoomControl: false, attributionControl: false } as L.MapOptions)
    map.current = m
    L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(m)
    // Standard OpenStreetMap tiles: free, no key; attribution required.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      minZoom: 11,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m)
    m.fitBounds(L.latLngBounds([PICKUP, DROPOFF]), { paddingTopLeft: [40, topPad], paddingBottomRight: [40, bottomPad + 30] })
    L.marker(PICKUP, { icon: pin('pickup'), interactive: false }).addTo(m)
    L.marker(DROPOFF, { icon: pin('dropoff'), interactive: false }).addTo(m)
    return () => {
      m.remove()
      map.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- road route ----
  useEffect(() => {
    const ac = new AbortController()
    fetchRoute(PICKUP, DROPOFF, ac.signal).then(setRoute).catch(() => {})
    return () => ac.abort()
  }, [])

  useEffect(() => {
    const m = map.current
    if (!m || !route) return
    const under = L.polyline(route, { color: '#fff', weight: 9, opacity: 0.95 }).addTo(m)
    const line = L.polyline(route, { color: '#00B14F', weight: 5 }).addTo(m)
    m.fitBounds(line.getBounds(), { paddingTopLeft: [40, topPad], paddingBottomRight: [40, bottomPad + 30] })
    return () => {
      under.remove()
      line.remove()
    }
  }, [route, topPad, bottomPad])

  // ---- vehicle on the route ----
  const showCar = progress !== undefined && !!vehicle
  useEffect(() => {
    const m = map.current
    if (!m || !showCar) return
    car.current = L.marker(PICKUP, { icon: vehicleIcon(vehicle!.src, vehicle!.emoji), interactive: false, zIndexOffset: 1000 }).addTo(m)
    return () => {
      car.current?.remove()
      car.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCar, vehicle?.src, vehicle?.emoji])

  useEffect(() => {
    if (!car.current || progress === undefined) return
    car.current.setLatLng(pointAt(route ?? [PICKUP, DROPOFF], progress))
  }, [progress, route])

  return <div ref={el} className="c-leaflet" role="img" aria-label="Map of the trip from Aeon Mall 1 to Russian Market" />
}

/** Point a fraction `f` of the way along a polyline. */
function pointAt(path: LatLngTuple[], f: number): LatLngTuple {
  const seg: number[] = [0]
  for (let k = 1; k < path.length; k++) seg.push(seg[k - 1] + dist(path[k - 1], path[k]))
  const d = Math.max(0, Math.min(1, f)) * seg[seg.length - 1]
  let k = 1
  while (k < seg.length - 1 && seg[k] < d) k++
  const a = path[k - 1]
  const b = path[k]
  const u = seg[k] === seg[k - 1] ? 1 : (d - seg[k - 1]) / (seg[k] - seg[k - 1])
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]
}
function dist(a: LatLngTuple, b: LatLngTuple) {
  const x = (b[1] - a[1]) * Math.cos(((a[0] + b[0]) / 2) * (Math.PI / 180))
  const y = b[0] - a[0]
  return Math.sqrt(x * x + y * y)
}
