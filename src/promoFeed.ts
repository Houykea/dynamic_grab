import { useEffect, useState } from 'react'
import { DB_KEY, DB_VERSION, seed } from './partner/data'
import type { DB, Promotion } from './partner/data'
import type { Offer } from './driver/offerData'
import type { PromoId } from './driver/types'

/**
 * Bridge between the partner portal and the driver app.
 * Promotions Grab has rolled out in the portal show up in the driver app's Home carousel,
 * and a driver's tap / "I'm interested" is counted back on the promotion.
 * Demo only: no backend. Both apps share the browser's localStorage, so open them in the
 * same browser and on the same address (e.g. localhost:5173/ and localhost:5173/partner).
 */
function readDb(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY)
    const db = raw ? (JSON.parse(raw) as DB) : null
    if (db?.version === DB_VERSION) return db
  } catch {
    /* unreadable: start from the sample data below */
  }
  // Driver app opened before the portal: start the shared demo data here, the portal will pick it up
  const fresh = seed()
  localStorage.setItem(DB_KEY, JSON.stringify(fresh))
  return fresh
}

const isLive = (p: Promotion) => p.status === 'live' && p.end >= new Date().toISOString().slice(0, 10)

function toOffer(p: Promotion, partner: string): Offer {
  return {
    id: ('promo:' + p.id) as PromoId,
    img: p.img,
    alt: `${partner}: ${p.title}`,
    title: p.title,
    points: p.details.length ? p.details : [`Offer from ${partner}, a Grab partner`],
    cta: "I'm interested",
    done: `Thanks! ${partner} will contact you within 2 days.`,
  }
}

export function livePromoOffers(): Offer[] {
  const db = readDb()
  return db.promotions.filter(isLive).map((p) => toOffer(p, db.partners.find((x) => x.id === p.partnerId)?.name ?? 'Grab partner'))
}

/** Live promotions, refreshed when the portal (another tab) rolls one out or stops it. */
export function useLivePromoOffers() {
  const [offers, setOffers] = useState<Offer[]>(livePromoOffers)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === DB_KEY && setOffers(livePromoOffers())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  return offers
}

export const isPromo = (id: string): id is PromoId => id.startsWith('promo:')

/** Count a driver's tap or lead on a partner promotion. */
export function countPromo(id: PromoId, what: 'taps' | 'leads') {
  const db = readDb()
  const p = db.promotions.find((x) => 'promo:' + x.id === id)
  if (!p) return
  p[what] += 1
  localStorage.setItem(DB_KEY, JSON.stringify(db))
}
