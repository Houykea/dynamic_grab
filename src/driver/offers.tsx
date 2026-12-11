import { BannerImg, T } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import type { Nav, OfferKey } from './types'
import { TopBar } from './shell'
import { offerById } from './offerData'
import type { Offer } from './offerData'

/** One tappable banner. */
export function Banner({ offer, onOpen }: { offer: Offer; onOpen: (id: OfferKey) => void }) {
  return (
    <button className="d-banner" onClick={() => onOpen(offer.id)}>
      <BannerImg src={offer.img} alt={offer.alt} />
    </button>
  )
}

/** Swipeable carousel: one slide per swipe, always lands exactly on a slide. */
export function Carousel({ offers, onOpen, auto }: { offers: Offer[]; onOpen: (id: OfferKey) => void; auto: boolean }) {
  const view = useRef<HTMLDivElement>(null)
  const [rawI, setI] = useState(0)
  const [dx, setDx] = useState(0) // live finger offset in px while swiping
  const [paused, setPaused] = useState(false)
  const g = useRef<{ x: number; y: number; axis: 'x' | 'y' | null } | null>(null)
  const swiped = useRef(false)
  const n = offers.length
  const i = Math.min(rawI, Math.max(0, n - 1)) // partner promotions can be stopped while the carousel is open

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
  id: OfferKey
  interested: boolean
  onInterest: (id: OfferKey) => void
}) {
  const o = offerById(id)
  return (
    <>
      <TopBar title={o.title} onBack={nav.pop} />
      <div className="d-body">
        <BannerImg className="d-offer-img" src={o.img} alt={o.alt} />
        <ul className="d-points">
          {o.points.map((p) => (
            <li key={p}>
              <span>✓</span>
              <T>{p}</T>
            </li>
          ))}
        </ul>
        {interested ? (
          <div className="d-card d-ok">
            <b><T>✓ Interest registered</T></b>
            <span className="d-muted"><T>{o.done}</T></span>
          </div>
        ) : (
          <button className="d-btn" onClick={() => onInterest(id)}>
            <T>{o.cta}</T>
          </button>
        )}
      </div>
    </>
  )
}
