import { router, type Href } from 'expo-router'
import type { MakerPlan } from '@/data/loans'

export type Tab = 'index' | 'earnings' | 'smartloan' | 'account'

export const nav = {
  back: () => (router.canGoBack() ? router.back() : router.replace('/')),
  tab: (t: Tab) => {
    if (router.canDismiss()) router.dismissAll()
    router.replace(t === 'index' ? '/' : `/${t}`)
  },
  /** The EV Smart Loan tab, opened on bank loans or on what EV makers rent out. */
  smartloan: (from: 'bank' | 'maker') => {
    if (router.canDismiss()) router.dismissAll()
    router.replace({ pathname: '/smartloan', params: { from } })
  },
  offer: (id: 'rent' | 'loan' | 'charge') => router.push({ pathname: '/offer', params: { id } } as unknown as Href),
  inbox: () => router.push('/inbox'),
  settings: () => router.push('/settings'),
  loan: (id: string, model: string, term: number) => router.push({ pathname: '/loan', params: { id, model, term: String(term) } }),
  makerOffer: (id: string, plan: MakerPlan) => router.push({ pathname: '/makeroffer', params: { id, plan } }),
}
