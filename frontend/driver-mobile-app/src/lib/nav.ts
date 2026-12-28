import { router, type Href } from 'expo-router'
import type { MakerPlan } from '@/data/loans'

export type Tab = 'index' | 'earnings' | 'bookings' | 'inbox' | 'account'

/** The two ways to get an EV: a loan from a bank, or renting from an EV maker. Each has its own page and steps. */
export type Way = 'loan' | 'rent'
export const wayOf = (plan: 'loan' | MakerPlan): Way => (plan === 'loan' ? 'loan' : 'rent')

const page = (way: Way, params: Record<string, string> = {}) => ({ pathname: way === 'loan' ? '/evloan' : '/evrent', params }) as unknown as Href

const tryEv = (way: Way) => ({ pathname: '/tryev', params: { way } }) as unknown as Href

const status = (id: string) => ({ pathname: '/request', params: { id } }) as unknown as Href

export const nav = {
  back: () => (router.canGoBack() ? router.back() : router.replace('/')),
  tab: (t: Tab) => {
    if (router.canDismiss()) router.dismissAll()
    router.replace(t === 'index' ? '/' : `/${t}`)
  },
  /** Try out EV: the loans and rentals to choose from. */
  ev: (way: Way) => router.push(tryEv(way)),
  /** A later step of that page. Each step is a page of its own, so Back goes one step back. */
  evStep: (way: Way, params: { step: string; model: string; cash?: string }) => router.push(page(way, params)),
  /** The status page of a request: every step, what was sent, payments, and cancelling. Back returns to the page before. */
  status: (id: string) => router.push(status(id)),
  /** After sending: that status page, without the steps behind it. */
  request: (id: string) => {
    if (router.canDismiss()) router.dismissAll()
    router.push(status(id))
  },
  /** Grab's check of the driver, which comes before any loan or rental. */
  check: () => router.push('/check' as Href),
  inbox: () => router.push('/inbox'),
  settings: () => router.push('/settings'),
  loan: (id: string, model: string, term: number) => router.push({ pathname: '/loan', params: { id, model, term: String(term) } }),
  /** The photos and the visit to the bank, then sending */
  loanRequest: (id: string, model: string, term: number) => router.push({ pathname: '/loanrequest', params: { id, model, term: String(term) } } as unknown as Href),
  makerOffer: (id: string, plan: MakerPlan) => router.push({ pathname: '/makeroffer', params: { id, plan } }),
}
