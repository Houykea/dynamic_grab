import { useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import type { Nav } from './types'
import EVCompare from './EVCompare'
import { TODAY_KEPT, TRIPS_TODAY } from './ev'
import { Icon } from './shell'
import LiveMap from './LiveMap'
import { Carousel } from './offers'
import { OFFERS } from './offerData'

// Bottom-sheet snap points (distance from top of the Home area)
const SHEET_HALF = 282 // default: map strip + sheet
const SHEET_FULL = 0 // sheet covers the map
const SHEET_PEEK = 96 // visible sheet height when collapsed (handle + auto-accept row)

export default function Home({ nav }: { nav: Nav }) {
  const [online, setOnline] = useState(true)
  const [auto, setAuto] = useState(false)
  const [showHi, setShowHi] = useState(true)
  const [openHi, setOpenHi] = useState(true)
  const [openNews, setOpenNews] = useState(true)
  const [moved, setMoved] = useState(false)
  const [recenter, setRecenter] = useState(0)
  const [onTrip] = useState(false) // carousel must not auto-rotate during a trip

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
    <div className="d-home" ref={homeRef}>
      {/* Map layer: fills the screen. Fallback drawing shows if tiles can't load (offline). */}
      <div className="d-maplayer">
        <MapArt />
        <LiveMap visibleH={mapH} recenterSignal={recenter} onMoved={setMoved} />
        <div className={'d-mapctl' + (top < 120 ? ' hide' : '')} style={{ top: top - 92 }}>
          <button
            className={'d-power' + (online ? ' on' : '')}
            aria-label={online ? 'Go offline' : 'Go online'}
            onClick={() => setOnline(!online)}
          >
            <Icon name="power" size={24} stroke={2.4} />
          </button>
          <span className={'d-online' + (online ? ' on' : '')}>{online ? "You're online" : "You're offline"}</span>
          <span className="d-spacer" />
          {moved && (
            <button className="d-recenter" onClick={() => setRecenter((n) => n + 1)} aria-label="Back to my location">
              <Icon name="pin" size={18} /> Re-center
            </button>
          )}
          <button className="d-fab" aria-label="Assistant">
            <Icon name="sparkle" />
          </button>
        </div>
      </div>

      {/* Bottom sheet: drag or tap the handle to snap between peek / half / full */}
      <div className={'d-sheet ' + snap + (dragTop !== null ? ' dragging' : '')} style={{ top }}>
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
            <span>{auto ? 'Auto-accept is on' : 'Accept jobs automatically'}</span>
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
                {l}
              </button>
            ))}
          </div>

          {/* Attraction carousel: first thing below the driver's tools, above the fold */}
          <section className="d-sec">
            <div className="d-sec-h static">Switch to EV</div>
            <Carousel offers={OFFERS} onOpen={nav.offer} auto={!onTrip} />
          </section>

          <Section title="Today's highlights" open={openHi} onToggle={() => setOpenHi(!openHi)}>
            {showHi ? (
              <div className="d-card d-hi">
                <div className="d-hi-top">
                  <span className="d-emoji" aria-hidden>
                    👏
                  </span>
                  <p>
                    Nice! You earned <b>៛2,921</b> more than yesterday.
                  </p>
                </div>

                {/* EV comparison: the driver's own day, replayed with an EV */}
                <EVCompare kept={TODAY_KEPT} trips={TRIPS_TODAY} />

                <div className="d-hi-actions">
                  <button className="d-trybtn" onClick={() => nav.push('tryev')}>
                    <Icon name="bolt" size={18} /> Try out EV
                  </button>
                  <button className="d-link grey" onClick={() => setShowHi(false)}>
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <p className="d-muted">No more highlights today.</p>
            )}
          </Section>

          <Section title="News" open={openNews} onToggle={() => setOpenNews(!openNews)}>
            <button className="d-card d-news ev" onClick={() => nav.push('pledge')}>
              <span className="d-news-ico">
                <Icon name="leaf" />
              </span>
              <span>
                <b>EV Pledge: priority now, EV later</b>
                <span className="d-muted">Still paying your tuk-tuk loan? Pledge today in your Wallet.</span>
              </span>
            </button>
            <div className="d-card d-news">
              <span className="d-news-ico grey">
                <Icon name="bulb" />
              </span>
              <span>
                <b>Rainy afternoon, more requests</b>
                <span className="d-muted">Go online 4–7 PM near Chroy Changvar to earn more.</span>
              </span>
            </div>
          </Section>
        </div>
      </div>
    </div>
  )
}

function Section({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <section className="d-sec">
      <button className="d-sec-h" onClick={onToggle} aria-expanded={open}>
        {title}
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
