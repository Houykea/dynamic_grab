import { useEffect, useRef } from 'react'
import L from 'leaflet'
import type { LatLngTuple } from 'leaflet'
import 'leaflet/dist/leaflet.css'

const ZOOM = 15

const driverIcon = L.divIcon({
  className: 'd-drv',
  html: '<span class="d-drv-pulse"></span><span class="d-drv-dot"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 3l7 17-7-4-7 4z" fill="#fff"/></svg></span>',
  iconSize: [44, 44],
  iconAnchor: [22, 22],
})

const passengerIcon = (name: string) =>
  L.divIcon({
    className: 'd-pax',
    html: `<span class="d-pax-ring"></span><span class="d-pax-dot"><svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="8" r="4" fill="#fff"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6z" fill="#fff"/></svg></span><span class="d-pax-tag">${name} · Ride request<b>Tap</b></span>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  })

const pinIcon = (kind: 'pickup' | 'dropoff') =>
  L.divIcon({ className: 'd-pin ' + kind, html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] })

const BOLT = '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M13 3L5 14h6l-1 7 8-11h-6z" fill="currentColor"/></svg>'
const WRENCH = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3l9-9a4 4 0 0 0-2-2z"/></svg>'
// Battery with swap arrows (battery-swap cabinet) and a wall socket (220V)
const SWAP = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="4" width="10" height="17" rx="2"/><path d="M10 2h4M12 9v5M10 12l2 2 2-2"/></svg>'
const SOCKET = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9.5 9v3M14.5 9v3M12 15.5h.01"/></svg>'
const ICON = { charge: BOLT, swap: SWAP, socket: SOCKET }

/**
 * One station pin. Charging pins carry at most two labels: partner state (the "G" mark) and a
 * price; roaming stations get a small blue "R" corner badge. Swap and socket pins (2W/3W) use
 * their own icon and colour; "?" with a dashed border = reported by a driver, not checked yet.
 * Built by the screen, so prices and partner state stay out of the map code.
 */
export type MapPin = {
  id: string
  pos: LatLngTuple
  kind: 'charge' | 'service' | 'swap' | 'socket'
  title: string
  text?: string // e.g. "៛675" or "-10%"
  partner?: boolean
  roaming?: boolean
  unverified?: boolean
  dim?: boolean // can't charge the driver's EV here
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

const stationIcon = (p: MapPin, selected: boolean) =>
  L.divIcon({
    className: 'd-st ' + p.kind + (p.partner ? ' partner' : '') + (selected ? ' sel' : '') + (p.dim ? ' nofit' : '') + (p.unverified ? ' unverified' : ''),
    html:
      p.kind === 'service'
        ? '<span>' + WRENCH + '</span>'
        : '<span>' + (p.partner ? '<i class="g">G</i>' : '') + (p.kind !== 'charge' || !p.partner ? ICON[p.kind] : '') + '<b>' + esc(p.text ?? '') + '</b>' + (p.roaming ? '<em>R</em>' : '') + '</span>',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  })

const NO_STATIONS: MapPin[] = []

export type Drive = { id: number; path: LatLngTuple[]; ms: number }

/**
 * Real, draggable map of Phnom Penh with the driver, a mock passenger and trip routes.
 * When idle, the driver is centred in the visible strip above the sheet (`visibleH` px).
 * During a job the map fits the route above the trip panel (`bottomPad` px).
 */
export default function LiveMap({
  visibleH,
  bottomPad,
  driverStart,
  recenterSignal,
  onMoved,
  passenger,
  onPassengerTap,
  route,
  pickup,
  dropoff,
  drive,
  onArrive,
  stations = NO_STATIONS,
  selectedStation = null,
  onStationTap,
}: {
  visibleH: number
  bottomPad: number
  driverStart: LatLngTuple
  recenterSignal: number
  onMoved: (moved: boolean) => void
  passenger: { pos: LatLngTuple; name: string } | null
  onPassengerTap: () => void
  route: LatLngTuple[] | null
  pickup: LatLngTuple | null
  dropoff: LatLngTuple | null
  drive: Drive | null
  onArrive: (id: number) => void
  stations?: MapPin[]
  selectedStation?: string | null
  onStationTap?: (id: string) => void
}) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const driver = useRef<L.Marker | null>(null)
  const pos = useRef<LatLngTuple>(driverStart)
  const intent = useRef(false) // true while the driver is touching / scrolling the map
  const userMoved = useRef(false)
  const tapRef = useRef(onPassengerTap)
  const arriveRef = useRef(onArrive)
  const paxRef = useRef(passenger)
  const stationTapRef = useRef(onStationTap)
  // Runs before the effects below, so they always see the latest props
  useEffect(() => {
    tapRef.current = onPassengerTap
    arriveRef.current = onArrive
    paxRef.current = passenger
    stationTapRef.current = onStationTap
  })

  // Place the driver in the middle of the visible strip, not the middle of the container.
  const focus = (animate: boolean) => {
    const m = map.current
    if (!m) return
    const pax = paxRef.current
    if (pax) {
      // Show both the driver and the waiting passenger (room for the label on top, controls at the bottom)
      intent.current = false
      m.fitBounds(L.latLngBounds([pos.current, pax.pos]), {
        paddingTopLeft: [60, 90],
        paddingBottomRight: [60, m.getSize().y - visibleH + 110],
        maxZoom: 16,
        animate,
      })
      userMoved.current = false
      onMoved(false)
      return
    }
    const offsetY = m.getSize().y / 2 - visibleH / 2
    const p = m.project(pos.current, ZOOM).add([0, offsetY])
    intent.current = false
    m.setView(m.unproject(p, ZOOM), ZOOM, { animate })
    userMoved.current = false
    onMoved(false)
  }

  const fit = (pts: LatLngTuple[]) => {
    const m = map.current
    if (!m || pts.length < 2) return
    intent.current = false
    m.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [40, 70], paddingBottomRight: [40, bottomPad + 30], maxZoom: 16, animate: true })
  }

  // ---- create map once ----
  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, { zoomControl: false, attributionControl: false, scrollWheelZoom: true } as L.MapOptions)
    map.current = m
    L.control.attribution({ position: 'topright', prefix: false }).addTo(m)
    // Standard OpenStreetMap tiles: free, no key; attribution required. Muted with CSS to fit the app theme.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      minZoom: 11,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m)
    driver.current = L.marker(pos.current, { icon: driverIcon, keyboard: false, interactive: false, zIndexOffset: 1000 }).addTo(m)
    // Only moves started by the driver's own input count as "moved away".
    const markIntent = () => (intent.current = true)
    const c = m.getContainer()
    c.addEventListener('pointerdown', markIntent)
    c.addEventListener('wheel', markIntent, { passive: true })
    m.on('moveend', () => {
      if (!intent.current) return
      intent.current = false
      userMoved.current = true
      onMoved(true)
    })
    focus(false)
    return () => {
      m.remove()
      map.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- idle: keep driver centred while the sheet moves ----
  useEffect(() => {
    if (!route && !userMoved.current) focus(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleH, route, passenger])

  useEffect(() => {
    if (!recenterSignal) return
    if (route) fit(route)
    else focus(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recenterSignal])

  // ---- passenger pin ----
  useEffect(() => {
    const m = map.current
    if (!m || !passenger) return
    const mk = L.marker(passenger.pos, { icon: passengerIcon(passenger.name), keyboard: true, title: `${passenger.name}, ride request. Tap to view.` })
      .addTo(m)
      .on('click', () => tapRef.current())
    return () => {
      mk.remove()
    }
  }, [passenger])

  // ---- charging / service station pins (EV driver) ----
  useEffect(() => {
    const m = map.current
    if (!m) return
    const mks = stations.map((s) =>
      L.marker(s.pos, {
        icon: stationIcon(s, s.id === selectedStation),
        keyboard: true,
        title: s.title,
        zIndexOffset: s.id === selectedStation ? 900 : 0,
      })
        .addTo(m)
        .on('click', () => stationTapRef.current?.(s.id)),
    )
    return () => mks.forEach((k) => k.remove())
  }, [stations, selectedStation])

  // ---- route + pickup / dropoff pins ----
  useEffect(() => {
    const m = map.current
    if (!m) return
    const layers: L.Layer[] = []
    if (route) {
      layers.push(L.polyline(route, { color: '#fff', weight: 9, opacity: 0.9 }).addTo(m))
      layers.push(L.polyline(route, { color: '#0B7A45', weight: 5 }).addTo(m))
      fit(route)
    }
    if (pickup) layers.push(L.marker(pickup, { icon: pinIcon('pickup'), interactive: false }).addTo(m))
    if (dropoff) layers.push(L.marker(dropoff, { icon: pinIcon('dropoff'), interactive: false }).addTo(m))
    return () => layers.forEach((l) => l.remove())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, pickup, dropoff])

  // ---- drive the marker along a path ----
  useEffect(() => {
    if (!drive || !driver.current) return
    const path = drive.path
    const seg: number[] = [0]
    for (let k = 1; k < path.length; k++) seg.push(seg[k - 1] + dist(path[k - 1], path[k]))
    const total = seg[seg.length - 1] || 1
    const svg = driver.current.getElement()?.querySelector('svg') as SVGElement | null
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ms = reduce ? 1 : drive.ms
    let raf = 0
    const t0 = performance.now()
    const step = (now: number) => {
      const f = Math.min(1, (now - t0) / ms)
      const d = ease(f) * total
      let k = 1
      while (k < seg.length - 1 && seg[k] < d) k++
      const a = path[k - 1]
      const b = path[k]
      const u = seg[k] === seg[k - 1] ? 1 : (d - seg[k - 1]) / (seg[k] - seg[k - 1])
      const p: LatLngTuple = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]
      pos.current = p
      driver.current!.setLatLng(p)
      if (svg) svg.style.transform = `rotate(${bearing(a, b)}deg)`
      if (f < 1) raf = requestAnimationFrame(step)
      else arriveRef.current(drive.id)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [drive])

  return <div ref={el} className="d-leaflet" role="application" aria-label="Map of Phnom Penh. Drag to move." />
}

function dist(a: LatLngTuple, b: LatLngTuple) {
  const x = (b[1] - a[1]) * Math.cos(((a[0] + b[0]) / 2) * (Math.PI / 180))
  const y = b[0] - a[0]
  return Math.sqrt(x * x + y * y)
}
function bearing(a: LatLngTuple, b: LatLngTuple) {
  const x = (b[1] - a[1]) * Math.cos(a[0] * (Math.PI / 180))
  const y = b[0] - a[0]
  return (Math.atan2(x, y) * 180) / Math.PI
}
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
