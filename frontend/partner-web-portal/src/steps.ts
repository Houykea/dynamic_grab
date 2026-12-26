/** What a new partner does before it goes live, and how far it is. Console reads it once and shares it with the pages. */
import { createContext, useContext, useEffect } from 'react'
import { usePortal } from './store'
import { isApiType, statusOf } from './onboard'
import { useApi } from './useApi'
import type { List } from './api'

const CHANGED = 'portal:offers'
/** Call after an offer or EV model is saved, so the menu follows. */
export const offersChanged = () => window.dispatchEvent(new Event(CHANGED))

/** `offers` is how many active loan offers or EV models the partner has; undefined until the API answers. */
export type Steps = { offers?: number; error?: string; asked: boolean }

/** `page` is the page that is open: offers can also be added through the API, so each page looks again. */
export function useReadSteps(page: string): Steps {
  const { me } = usePortal()
  const isNew = !!me && isApiType(me.type) && statusOf(me) !== 'live'
  const { data, error, reload } = useApi<List<{ is_active: boolean }>>(!isNew ? null : me.type === 'bank' ? '/v1/loan-products' : '/v1/ev-models')
  useEffect(() => reload(), [page, reload])
  useEffect(() => {
    window.addEventListener(CHANGED, reload)
    return () => window.removeEventListener(CHANGED, reload)
  }, [reload])
  return { offers: data?.data.filter((x) => x.is_active).length, error, asked: isNew && statusOf(me) === 'golive_requested' }
}

export const StepsContext = createContext<Steps>({ asked: false })
export const useSteps = () => useContext(StepsContext)
