import { router } from 'expo-router'
import type { MakerPlan } from '@/data/loans'

export type Tab = 'index' | 'updates' | 'account'

export const nav = {
  back: () => (router.canGoBack() ? router.back() : router.replace('/')),
  tab: (t: Tab) => {
    if (router.canDismiss()) router.dismissAll()
    router.replace(t === 'index' ? '/' : `/${t}`)
  },
  loan: (id: string, model: string, term: number) => router.push({ pathname: '/loan', params: { id, model, term: String(term) } }),
  makerOffer: (id: string, plan: MakerPlan) => router.push({ pathname: '/makeroffer', params: { id, plan } }),
}
