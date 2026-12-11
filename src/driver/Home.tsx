import { T } from '../i18n'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import type { Nav } from './types'
import EVCompare from './EVCompare'
import { YESTERDAY_KEPT } from './ev'
import { riel } from './types'
import type { LatLngTuple } from 'leaflet'
import type { Ride } from './rides'
import { fetchRoute } from './rides'
import type { Drive } from './LiveMap'
import { JobOffer, TripPanel } from './Trip'
import type { Phase } from './Trip'
import { Icon } from './shell'
import LiveMap from './LiveMap'
import { Carousel } from './offers'
import { OFFERS } from './offerData'
import { useLivePromoOffers } from '../promoFeed'
import type { Mode } from './types'
import type { Layers } from './stations'
import { STATIONS, km } from './stations'
import { CHARGE_STATIONS } from './partner/network'
import type { Driver } from './partner/pricing'
import { filterStations } from './partner/labels'
import { useRules } from './partner/ucnet'
import type { MapPin } from './LiveMap'
import { Legend } from './Legend'
import type { ChargeState } from './chargeData'
import { EVSheet, LayerChips, MapHelp, StationPanel } from './EVHome'
import { chargePin, isPoint, pointPin } from './stationView'
import type { StationPhase } from './EVHome'
import type { AnyStation } from './stationView'
import { GetHelp } from './EVScreens'
import { usePoints } from './partner/pointsStore'
import type { ChargeSession } from './chargeData'
import { PointPanel, ReportSpot } from './Points'

// Bottom-sheet snap points (distance from top of the Home area)
const SHEET_HALF = 282 // default: map strip + sheet
const SHEET_FULL = 0 // sheet covers the map
const SHEET_PEEK = 96 // visible sheet height when collapsed (handle + auto-accept row)

const PANEL_H = { offer: 360, trip: 250 } // trip panel heights, for map padding
const MS_TO_PICKUP = 4500
const MS_TO_DROP = 7000
const MS_TO_STATION = 5000
const STATION_PAD = 330

export default function Home({
  nav,
  kept,
  trips,
  driverPos,
  ride,
  onComplete,
  mode = 'petrol',
  charge,
  layers,
  driver = { linked: false, active: false, vehicleType: '3W' },
  onLayers,
  onDriverPos,
  evTrips = 0,
  cash = 0,
  onPayPoint,
}: {
  nav: Nav
  kept: number
  trips: number
  driverPos: LatLngTuple
  ride: Ride | null
  onComplete: (ride: Ride) => void
  mode?: Mode
  charge?: ChargeState
  layers?: Layers
  driver?: Driver
  onLayers?: (l: Layers) => void
  onDriverPos?: (p: LatLngTuple) => void
  evTrips?: number
  cash?: number // Cash Wallet, pays swap and socket points
  onPayPoint?: (r: ChargeSession) => void
}) {
  const ev = mode === 'ev'
  const [online, setOnline] = useState(true)
  const [auto, setAuto] = useState(false)
  const [showHi, setShowHi] = useState(true)
  const [openHi, setOpenHi] = useState(true)
  const [openNews, setOpenNews] = useState(true)
  const [moved, setMoved] = useState(false)
  const [recenter, setRecenter] = useState(0)

  // ---- mock job: tap passenger → offer → pickup → drop-off → pay-check ----
  const [phase, setPhase] = useState<Phase>('idle')
  const [toPickup, setToPickup] = useState<LatLngTuple[] | null>(null)
  const [tripPath, setTripPath] = useState<LatLngTuple[] | null>(null)
  const [drive, setDrive] = useState<Drive | null>(null)
  const onTrip = phase !== 'idle' // carousel must not auto-rotate during a job
  const promos = useLivePromoOffers() // partner promotions Grab rolled out from the partner portal
  const [helpOver, setHelpOver] = useState(false) // Get help on top of an active trip

  useEffect(() => {
    if (phase !== 'offer' || !ride) return
    const ac = new AbortController()
    fetchRoute(driverPos, ride.pickup.pos, ac.signal).then(setToPickup).catch(() => {})
    fetchRoute(ride.pickup.pos, ride.dropoff.pos, ac.signal).then(setTripPath).catch(() => {})
    return () => ac.abort()
  }, [phase, ride, driverPos])

  const openOffer = () => {
    if (!ride) return
    // straight lines first, replaced by road routes when they arrive
    setToPickup([driverPos, ride.pickup.pos])
    setTripPath([ride.pickup.pos, ride.dropoff.pos])
    setPhase('offer')
  }
  const decline = useCallback(() => setPhase('idle'), [])
  const accept = () => {
    setPhase('toPickup')
    setDrive({ id: 1, path: toPickup!, ms: MS_TO_PICKUP })
  }
  const startTrip = () => {
    setPhase('toDrop')
    setDrive({ id: 2, path: tripPath!, ms: MS_TO_DROP })
  }
  // ---- EV: tap a station pin → panel → Go (drive there) → "You're here" ----
  const [station, setStation] = useState<AnyStation | null>(null)
  const [legend, setLegend] = useState(false)
  const rules = useRules()
  const [stPhase, setStPhase] = useState<StationPhase>('view')
  const [stRoute, setStRoute] = useState<LatLngTuple[] | null>(null)
  const stToken = useRef(0)
  const pickStation = (s: AnyStation) => {
    if (onTrip) return
    const t = ++stToken.current
    setStation(s)
    setStPhase('view')
    setStRoute([driverPos, s.pos])
    fetchRoute(driverPos, s.pos)
      .then((r) => t === stToken.current && setStRoute(r))
      .catch(() => {})
  }
  const goStation = () => {
    setStPhase('going')
    setDrive({ id: 3, path: stRoute!, ms: MS_TO_STATION })
  }
  const closeStation = () => {
    stToken.current++
    if (stPhase === 'going') setDrive(null)
    setStation(null)
    setStRoute(null)
  }
  // Pins: public chargers + swap/socket points (all, or Grab partners only) + service centres; the open station always stays
  const points = usePoints()
  const [report, setReport] = useState(false)
  const { linked, vehicleType, profile, active } = driver
  const shownStations = useMemo<MapPin[] | undefined>(() => {
    if (!ev || !layers) return undefined
    const d = { linked, active: linked, vehicleType, profile }
    const charge = CHARGE_STATIONS.filter((s) => s.id === station?.id || (layers.charge && filterStations([s], rules, layers.partners).length > 0))
    const pts = points.filter((p) => p.id === station?.id || (layers.charge && (!layers.partners || (p.grabPrice !== null && p.status === 'verified'))))
    const service = STATIONS.filter((s) => s.kind === 'service' && (layers.service || s.id === station?.id))
    return [
      ...charge.map((s) => chargePin(s, rules, d)),
      ...pts.map((p) => pointPin(p, { linked, active, vehicleType, profile })),
      ...service.map((s) => ({ id: s.id, pos: s.pos, kind: 'service' as const, title: s.name + ', service centre' })),
    ]
  }, [ev, layers, station, rules, linked, vehicleType, profile, active, points])
  const tapPin = (id: string) => {
    const s = CHARGE_STATIONS.find((x) => x.id === id) ?? points.find((x) => x.id === id) ?? STATIONS.find((x) => x.id === id)
    if (s) pickStation(s)
  }

  const arrived = (id: number) => {
    if (id === 3) {
      setStPhase('here')
      if (station) onDriverPos?.(station.pos)
      return
    }
    setPhase(id === 1 ? 'atPickup' : 'atDrop')
  }

  const routeShown = station
    ? stRoute
    : phase === 'offer' && toPickup && tripPath
      ? [...toPickup, ...tripPath]
      : phase === 'toPickup' || phase === 'atPickup'
        ? toPickup
        : phase === 'toDrop' || phase === 'atDrop'
          ? tripPath
          : null

  // ---- draggable bottom sheet ----
  const homeRef = useRef<HTMLDivElement>(null)
  const [homeH, setHomeH] = useState(700)
  const [snap, setSnap] = useState<'peek' | 'half' | 'full'>('half')
  const [dragTop, setDragTop] = useState<number | null>(null)
  const drag = useRef<{ y: number; top: number; moved: boolean } | null>(null)

  useLayoutEffect(() => {
    const el = homeRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setHomeH(el.clientHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const snaps = { full: SHEET_FULL, half: SHEET_HALF, peek: Math.max(SHEET_HALF, homeH - SHEET_PEEK) }
  const top = dragTop ?? snaps[snap]
  const mapH = Math.min(top, snaps.peek) // visible map height (driver is centred in it)

  const onDown = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { y: e.clientY, top: snaps[snap], moved: false }
  }
  const onMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dy = e.clientY - d.y
    if (Math.abs(dy) > 5) d.moved = true
    if (d.moved) setDragTop(Math.min(snaps.peek, Math.max(snaps.full, d.top + dy)))
  }
  const onUp = () => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (!d.moved) {
      // tap on the handle: half ↔ peek, full → half
      setSnap(snap === 'half' ? 'peek' : 'half')
    } else {
      const t = dragTop ?? d.top
      const order = (['full', 'half', 'peek'] as const).map((k) => [k, Math.abs(snaps[k] - t)] as const)
      setSnap(order.sort((a, b) => a[1] - b[1])[0][0])
    }
    setDragTop(null)
  }
  const sheetLabel = snap === 'peek' ? 'Show panel' : 'Hide panel to see the map'

  return (
    <div className={'d-home' + (ev ? ' ev' : '')} ref={homeRef}>
      {/* Map layer: fills the screen. Fallback drawing shows if tiles can't load (offline). */}
      <div className="d-maplayer">
        <MapArt />
        <LiveMap
          visibleH={mapH}
          bottomPad={station ? STATION_PAD : phase === 'offer' ? PANEL_H.offer : PANEL_H.trip}
          driverStart={driverPos}
          recenterSignal={recenter}
          onMoved={setMoved}
          passenger={online && phase === 'idle' && !station && ride ? { pos: ride.pickup.pos, name: ride.passenger } : null}
          onPassengerTap={openOffer}
          route={routeShown}
          pickup={onTrip && ride && phase !== 'toDrop' && phase !== 'atDrop' ? ride.pickup.pos : null}
          dropoff={onTrip && ride ? ride.dropoff.pos : null}
          drive={drive}
          onArrive={arrived}
          stations={onTrip ? undefined : shownStations}
          selectedStation={station?.id ?? null}
          onStationTap={tapPin}
        />
        {ev && layers && onLayers && !onTrip && !station && <LayerChips layers={layers} onChange={onLayers} onLegend={() => setLegend(true)} />}
        {ev && <MapHelp onClick={() => (onTrip ? setHelpOver(true) : nav.push('help'))} />}
        <div className={'d-mapctl' + (top < 120 || onTrip || station ? ' hide' : '')} style={{ top: top - 92 }}>
          <button
            className={'d-power' + (online ? ' on' : '')}
            aria-label={online ? 'Go offline' : 'Go online'}
            onClick={() => setOnline(!online)}
          >
            <Icon name="power" size={24} stroke={2.4} />
          </button>
          <span className={'d-online' + (online ? ' on' : '')}><T>{online ? "You're online" : "You're offline"}</T></span>
          <span className="d-spacer" />
          {moved && (
            <button className="d-recenter" onClick={() => setRecenter((n) => n + 1)} aria-label="Back to my location">
              <Icon name="pin" size={18} /> <T>Re-center</T>
            </button>
          )}
          <button className="d-fab" aria-label="Assistant">
            <Icon name="sparkle" />
          </button>
        </div>
      </div>

      {/* Job UI replaces the sheet while a ride is active */}
      {phase === 'offer' && ride && <JobOffer ride={ride} onAccept={accept} onDecline={decline} />}
      {onTrip && phase !== 'offer' && ride && (
        <TripPanel
          ride={ride}
          phase={phase}
          driveMs={phase === 'toPickup' ? MS_TO_PICKUP : MS_TO_DROP}
          onStart={startTrip}
          onComplete={() => onComplete(ride)}
        />
      )}

      {station && !onTrip && isPoint(station) && (
        <PointPanel
          point={points.find((p) => p.id === station.id) ?? station}
          dist={km(driverPos, station.pos)}
          phase={stPhase}
          driver={driver}
          cash={cash}
          sessions={charge?.sessions ?? []}
          nav={nav}
          onGo={goStation}
          onClose={closeStation}
          onPay={(r) => onPayPoint?.(r)}
        />
      )}
      {station && !onTrip && !isPoint(station) && (
        <StationPanel
          station={station}
          dist={km(driverPos, station.pos)}
          phase={stPhase}
          driver={driver}
          nav={nav}
          onGo={goStation}
          onClose={closeStation}
        />
      )}

      {legend && <Legend onClose={() => setLegend(false)} />}
      {report && <ReportSpot pos={driverPos} onClose={() => setReport(false)} />}

      {helpOver && onTrip && (
        <div className="d-overlay" role="dialog" aria-label="Get help">
          <GetHelp nav={{ ...nav, pop: () => setHelpOver(false) }} overTrip />
        </div>
      )}

      {/* Bottom sheet: drag or tap the handle to snap between peek / half / full */}
      <div className={'d-sheet ' + snap + (dragTop !== null ? ' dragging' : '') + (onTrip || station ? ' away' : '')} style={{ top }}>
        <button
          className="d-handle"
          aria-label={sheetLabel}
          aria-expanded={snap !== 'peek'}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') setSnap(snap === 'peek' ? 'half' : 'full')
            if (e.key === 'ArrowDown') setSnap(snap === 'full' ? 'half' : 'peek')
          }}
        >
          <span className="d-grab" />
        </button>
        <div className="d-sheet-body">
          <button className={'d-auto' + (auto ? ' on' : '')} onClick={() => setAuto(!auto)}>
            <Icon name="bolt" size={18} />
            <span><T>{auto ? 'Auto-accept is on' : 'Accept jobs automatically'}</T></span>
            <span className={'d-switch' + (auto ? ' on' : '')} />
          </button>

          <div className="d-quick">
            {[
              ['car', 'Service types'],
              ['pin', 'My destination'],
              ['bolt', 'Auto-accept'],
              ['dots', 'More'],
            ].map(([i, l]) => (
              <button key={l} onClick={l === 'More' ? () => nav.push('account') : l === 'Auto-accept' ? () => setAuto(!auto) : undefined}>
                <span className="d-quick-ico">
                  <Icon name={i} />
                </span>
                <T>{l}</T>
              </button>
            ))}
          </div>

          {ev && charge ? (
            <EVSheet nav={nav} kept={kept} trips={evTrips} todayTrips={trips} charge={charge} driver={driver} driverPos={driverPos} onPick={pickStation} onReport={() => setReport(true)} />
          ) : (
            <>
          {/* Attraction carousel: first thing below the driver's tools, above the fold */}
          <section className="d-sec">
            <div className="d-sec-h static"><T>Switch to EV</T></div>
            <Carousel offers={[...OFFERS, ...promos]} onOpen={nav.offer} auto={!onTrip} />
          </section>

          <Section title="Today's highlights" open={openHi} onToggle={() => setOpenHi(!openHi)}>
            {showHi ? (
              <div className="d-card d-hi">
                <div className="d-hi-top">
                  <span className="d-emoji" aria-hidden>
                    👏
                  </span>
                  <p>
                    <T>Nice! You earned</T> <b><T>{riel(kept - YESTERDAY_KEPT)}</T></b> <T>more than yesterday.</T>
                  </p>
                </div>

                {/* EV comparison: the driver's own day, replayed with an EV */}
                <EVCompare kept={kept} trips={trips} />

                <div className="d-hi-actions">
                  <button className="d-trybtn" onClick={() => nav.push('tryev')}>
                    <Icon name="bolt" size={18} /> <T>Try out EV</T>
                  </button>
                  <button className="d-link grey" onClick={() => setShowHi(false)}>
                    <T>Close</T>
                  </button>
                </div>
              </div>
            ) : (
              <p className="d-muted"><T>No more highlights today.</T></p>
            )}
          </Section>

          <Section title="News" open={openNews} onToggle={() => setOpenNews(!openNews)}>
            <div className="d-card d-news">
              <span className="d-news-ico grey">
                <Icon name="bulb" />
              </span>
              <span>
                <b><T>Rainy afternoon, more requests</T></b>
                <span className="d-muted"><T>Go online 4–7 PM near Chroy Changvar to earn more.</T></span>
              </span>
            </div>
          </Section>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function Section({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <section className="d-sec">
      <button className="d-sec-h" onClick={onToggle} aria-expanded={open}>
        <T>{title}</T>
        <span className={'d-caret' + (open ? ' open' : '')}>
          <Icon name="chevron" size={16} />
        </span>
      </button>
      {open && children}
    </section>
  )
}

/** Offline fallback drawn under the live tiles. */
function MapArt() {
  return (
    <svg className="d-map-svg" viewBox="0 0 390 700" preserveAspectRatio="xMidYMin slice" aria-hidden>
      <rect width="390" height="700" fill="#EEF2EF" />
      <g stroke="#fff" strokeWidth="7" fill="none" strokeLinecap="round">
        <path d="M-10 120 L400 90M60 -10 L120 700M-10 250 L400 220M250 -10 L210 700" />
      </g>
      <path d="M190 -10 C230 60 200 110 240 160 C270 200 260 250 300 340 L360 340 C320 250 330 200 300 150 C270 100 280 50 250 -10 Z" fill="#B9D7EA" />
    </svg>
  )
}
