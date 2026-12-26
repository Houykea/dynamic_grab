/** The loan offers and EVs that partners send through the API, read for Grab staff, and which ones staff rolled out. */
import { useEffect, useState } from 'react'
import { usePortal } from '../../partner-web-portal/src/store'
import { usd, usd2 } from '../../partner-web-portal/src/data'
import type { EvModel, List, LoanProduct } from '../../partner-web-portal/src/api'
import { statusOf } from '../../partner-web-portal/src/onboard'
import { sayError } from '../../partner-web-portal/src/useApi'

/** `partnerId` is the partner's id in the portal. */
export type PartnerOffer = { id: string; partnerId: string; live: boolean } & ({ kind: 'loan'; loan: LoanProduct } | { kind: 'ev'; ev: EvModel })
export type OfferState = 'check' | 'rolled' | 'testing' | 'off' | 'stock'

/** A loan's payment each month, from the yearly rate. */
export const monthly = (amount: number, rate: number, term: number) => (rate ? (amount * (rate / 1200)) / (1 - (1 + rate / 1200) ** -term) : amount / term)

export const rateOf = (l: LoanProduct) => (l.rate_min_pct === l.rate_max_pct ? `${l.rate_min_pct}%` : `${l.rate_min_pct}–${l.rate_max_pct}%`)
export const months = (n: number) => `${n} ${n === 1 ? 'month' : 'months'}`

/** The offer in one line. */
export function lineOf(o: { kind: 'loan'; loan: LoanProduct } | { kind: 'ev'; ev: EvModel }) {
  if (o.kind === 'loan') return { main: rateOf(o.loan) + ' a year', note: `Up to ${usd(o.loan.max_amount_usd)}, ${o.loan.term_months.join(', ')} months` }
  const { rent_per_day_usd: rent, rtb_per_day_usd: rtb, rtb_months: n, price_usd: price } = o.ev
  if (rent) return { main: usd2(rent) + ' a day', note: price ? `Rent, or buy for ${usd(price)}` : 'Rent' }
  if (rtb && n) return { main: usd2(rtb) + ' a day', note: `Theirs after ${months(n)}, or buy for ${usd(price)}` }
  return { main: usd(price), note: 'To buy' }
}

/** Every partner's own offers, read again every 10 seconds so a new one appears by itself. */
export function usePartnerOffers() {
  const { db, api } = usePortal()
  const { call, ready } = api
  const key = db.partners
    .filter((p) => p.type !== 'admin' && ready(p.id))
    .map((p) => [p.id, p.type, statusOf(p) === 'live' ? 'live' : ''].join('|'))
    .join(' ')
  const [got, setGot] = useState<{ key: string; offers: PartnerOffer[]; error: string } | null>(null)
  useEffect(() => {
    let stop = false
    const read = async (one: string): Promise<PartnerOffer[]> => {
      const [partnerId, type, live] = one.split('|')
      const base = { partnerId, live: !!live }
      if (type === 'bank') return (await call<List<LoanProduct>>('GET', '/v1/loan-products', undefined, partnerId)).data.map((loan) => ({ ...base, kind: 'loan', id: loan.id, loan }))
      return (await call<List<EvModel>>('GET', '/v1/ev-models', undefined, partnerId)).data.map((ev) => ({ ...base, kind: 'ev', id: ev.id, ev }))
    }
    const load = async () => {
      // One partner that does not answer does not hide the others
      const all = await Promise.allSettled((key ? key.split(' ') : []).map(read))
      if (stop) return
      const failed = all.find((r) => r.status === 'rejected')
      setGot({ key, offers: all.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])), error: failed ? sayError(failed.reason) : '' })
    }
    load()
    const timer = setInterval(load, 10_000)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [key, call])
  return { offers: got?.offers ?? [], error: got?.error ?? '', loading: got?.key !== key }
}

/* Which offers staff rolled out: offer id -> when. Kept in this browser until the server has a place for it. */
const KEY = 'gp-partner-rollouts'
function load(): Record<string, string> {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '') as Record<string, string>) ?? {}
  } catch {
    return {}
  }
}
export function useRollouts() {
  const [rolled, setRolled] = useState(load)
  const set = (id: string, on: boolean) => {
    const next = { ...rolled }
    if (on) next[id] = new Date().toISOString()
    else delete next[id]
    setRolled(next)
    localStorage.setItem(KEY, JSON.stringify(next))
  }
  return { rolled, set }
}

/** What stops an offer comes before whether staff rolled it out. */
export function stateOf(o: PartnerOffer, rolled: Record<string, string>): OfferState {
  if (!o.live) return 'testing'
  if (!(o.kind === 'loan' ? o.loan : o.ev).is_active) return 'off'
  if (o.kind === 'ev' && o.ev.stock < 1) return 'stock'
  return rolled[o.id] ? 'rolled' : 'check'
}
