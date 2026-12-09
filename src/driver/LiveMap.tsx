import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Driver position: central Phnom Penh, near Wat Phnom / Daun Penh
const DRIVER: L.LatLngTuple = [11.5705, 104.9215]
const ZOOM = 15

const driverIcon = L.divIcon({
  className: 'd-drv',
  html: '<span class="d-drv-pulse"></span><span class="d-drv-dot"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 3l7 17-7-4-7 4z" fill="#fff"/></svg></span>',
  iconSize: [44, 44],
  iconAnchor: [22, 22],
})

/**
 * Real, draggable map of Phnom Penh. The map fills the whole Home area, but the
 * driver is kept in the visible strip above the bottom sheet (`visibleH` px).
 */
export default function LiveMap({
  visibleH,
  recenterSignal,
  onMoved,
}: {
  visibleH: number
  recenterSignal: number
  onMoved: (moved: boolean) => void
}) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const intent = useRef(false) // true while the driver is touching / scrolling the map
  const userMoved = useRef(false)

  // Place the driver in the middle of the visible strip, not the middle of the container.
  const focus = (animate: boolean) => {
    const m = map.current
    if (!m) return
    const offsetY = m.getSize().y / 2 - visibleH / 2
    const p = m.project(DRIVER, ZOOM).add([0, offsetY])
    intent.current = false
    m.setView(m.unproject(p, ZOOM), ZOOM, { animate })
    userMoved.current = false
    onMoved(false)
  }

  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, {
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: true,
      tap: true,
    } as L.MapOptions)
    map.current = m
    L.control.attribution({ position: 'topright', prefix: false }).addTo(m)
    // Standard OpenStreetMap tiles: free, no key; attribution required. Muted with CSS to fit the app theme.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      minZoom: 11,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m)
    L.marker(DRIVER, { icon: driverIcon, keyboard: false, interactive: false }).addTo(m)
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

  // Keep the driver centred in the visible map while the sheet moves (unless the driver panned away).
  useEffect(() => {
    if (!userMoved.current) focus(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleH])

  useEffect(() => {
    if (recenterSignal) focus(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recenterSignal])

  return <div ref={el} className="d-leaflet" role="application" aria-label="Map of Phnom Penh. Drag to move." />
}
