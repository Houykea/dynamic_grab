import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import type { Nav, OfferId } from './types'
import { TopBar } from './shell'
import { OWN_OFFER, offerById } from './offerData'
import type { Offer } from './offerData'

/** One tappable banner. */
export function Banner({ offer, onOpen }: { offer: Offer; onOpen: (id: OfferId) => void }) {
  return (
    <button className="d-banner" onClick={() => onOpen(offer.id)}>
      <img src={offer.img} alt={offer.alt} draggable={false} />
    </button>
  )
}

/** Swipeable carousel: one slide per swipe, always lands exactly on a slide. */
export function Carousel({ offers, onOpen, auto }: { offers: Offer[]; onOpen: (id: OfferId) => void; auto: boolean }) {
  const view = useRef<HTMLDivElement>(null)
  const [i, setI] = useState(0)
  const [dx, setDx] = useState(0) // live finger offset in px while swiping
  const [paused, setPaused] = useState(false)
  const g = useRef<{ x: number; y: number; axis: 'x' | 'y' | null } | null>(null)
  const swiped = useRef(false)
  const n = offers.length

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!auto || paused || reduce) return
    const id = setInterval(() => setI((k) => (k + 1) % n), 5000)
    return () => clearInterval(id)
  }, [auto, paused, n])

  const onDown = (e: PointerEvent) => {
    g.current = { x: e.clientX, y: e.clientY, axis: null }
    swiped.current = false
    setPaused(true)
  }
  const onMove = (e: PointerEvent) => {
    const s = g.current
    if (!s) return
    const mx = e.clientX - s.x
    const my = e.clientY - s.y
    if (!s.axis && Math.max(Math.abs(mx), Math.abs(my)) > 8) {
      s.axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'
      if (s.axis === 'x') e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (s.axis === 'x') {
      swiped.current = true
      // resist at the ends
      const edge = (i === 0 && mx > 0) || (i === n - 1 && mx < 0)
      setDx(edge ? mx / 3 : mx)
    }
  }
  const onUp = () => {
    const s = g.current
    g.current = null
    if (s?.axis === 'x') {
      const w = view.current?.clientWidth ?? 1
      if (dx < -w * 0.18 && i < n - 1) setI(i + 1)
      else if (dx > w * 0.18 && i > 0) setI(i - 1)
    }
    setDx(0)
  }

  return (
    <div
      className="d-carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
    >
      <div
        ref={view}
        className="d-cview"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onClickCapture={(e) => {
          // a swipe must not count as a tap on the banner
          if (swiped.current) {
            e.stopPropagation()
            e.preventDefault()
            swiped.current = false
          }
        }}
      >
        <div
          className={'d-ctrack' + (dx ? ' dragging' : '')}
          style={{ transform: `translateX(calc(${-i * 100}% + ${dx}px))` }}
        >
          {offers.map((o, k) => (
            <div key={o.id} className="d-cslide" aria-hidden={k !== i}>
              <Banner offer={o} onOpen={onOpen} />
            </div>
          ))}
        </div>
      </div>
      <div className="d-cdots" role="tablist">
        {offers.map((o, k) => (
          <button key={o.id} role="tab" aria-selected={i === k} aria-label={o.title} className={i === k ? 'on' : ''} onClick={() => setI(k)} />
        ))}
      </div>
    </div>
  )
}
/** Offer detail: captures interest (lifecycle stage 2, Driver Registration). */
export function OfferScreen({
  nav,
  id,
  interested,
  onInterest,
}: {
  nav: Nav
  id: OfferId
  interested: boolean
  onInterest: (id: OfferId) => void
}) {
  const o = offerById(id)
  return (
    <>
      <TopBar title={o.title} onBack={nav.pop} />
      <div className="d-body">
        <img className="d-offer-img" src={o.img} alt={o.alt} />
        <ul className="d-points">
          {o.points.map((p) => (
            <li key={p}>
              <span>✓</span>
              {p}
            </li>
          ))}
        </ul>
        {interested ? (
          <div className="d-card d-ok">
            <b>✓ Interest registered</b>
            <span className="d-muted">{o.done}</span>
          </div>
        ) : (
          <button className="d-btn" onClick={() => onInterest(id)}>
            {o.cta}
          </button>
        )}
        <button className="d-link center" onClick={() => nav.push('pledge')}>
          Still paying a loan? See EV Pledge →
        </button>
      </div>
    </>
  )
}

/** "Try out EV": the two ways to start, side by side in one decision page. */
export function TryEV({ nav }: { nav: Nav }) {
  const paths = [
    {
      offer: offerById('rent'),
      best: 'Best if you want to try first',
      facts: ['$5/day', 'No deposit', 'Stop anytime'],
      btn: 'Rent an EV',
    },
    {
      offer: OWN_OFFER,
      best: "Best if you're ready to switch",
      facts: ['$0 down', '$5.26/day', 'Yours in 4 yrs'],
      btn: 'Own as you drive',
    },
  ]
  return (
    <>
      <TopBar title="Try out EV" onBack={nav.pop} />
      <div className="d-body">
        <div>
          <h2 className="d-tryh">Pick how you start</h2>
          <p className="d-muted">Keep about ៛1,900 more per trip with an EV.</p>
        </div>

        {paths.map((p, k) => (
          <div key={p.offer.id} className="d-path">
            <span className="d-path-n">{k + 1}</span>
            <Banner offer={p.offer} onOpen={nav.offer} />
            <span className="d-path-best">{p.best}</span>
            <div className="d-facts">
              {p.facts.map((f) => (
                <span key={f}>{f}</span>
              ))}
            </div>
            <button className="d-btn" onClick={() => nav.offer(p.offer.id)}>
              {p.btn}
            </button>
          </div>
        ))}

        <table className="d-cmp">
          <thead>
            <tr>
              <th />
              <th>Rent</th>
              <th>Own</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Per day</td>
              <td>$5</td>
              <td>$5.26</td>
            </tr>
            <tr>
              <td>Upfront</td>
              <td>No deposit</td>
              <td>$0 (trade-in)</td>
            </tr>
            <tr>
              <td>EV is yours</td>
              <td>No</td>
              <td>After 4 yrs</td>
            </tr>
            <tr>
              <td>Stop anytime</td>
              <td>Yes</td>
              <td>No</td>
            </tr>
          </tbody>
        </table>

        <button className="d-link center" onClick={() => nav.push('pledge')}>
          Still paying your tuk-tuk loan? See EV Pledge →
        </button>
      </div>
    </>
  )
}