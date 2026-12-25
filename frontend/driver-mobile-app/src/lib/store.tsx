import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import type { Kind } from '@/data/loans'
import { ApiError, api, type DriverView, type RegisterForm, type SignUp, type Status } from './api'
import { nav } from './nav'

const EVERY = 3000 // ms between looks for news from Grab, the bank or the maker

/** What the driver did themself is not news. */
const OWN: Status[] = ['sent_to_bank', 'sent_to_maker', 'cancelled']

const KIND = { tuktuk: 'tuk-tuk', moto: 'moto', car: 'car' } as const

function useAccount() {
  /** undefined: not known yet. null: signed out. */
  const [view, setView] = useState<DriverView | null | undefined>(undefined)
  const [offline, setOffline] = useState(false)
  const [kind, setKind] = useState<Kind | null>(null)
  const [modelId, setModelId] = useState<string | null>(null)
  // Counts what the driver did, so a slower answer from before does not undo it on the screen
  const acts = useRef(0)

  const show = useCallback((v: DriverView | null) => {
    acts.current++
    setView(v)
  }, [])

  const look = useCallback(async () => {
    const since = acts.current
    try {
      const v = await api<DriverView>('')
      if (since === acts.current) setView(v)
      setOffline(false)
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        if (since === acts.current) setView(null)
        setOffline(false)
      } else setOffline(true)
    }
  }, [])

  const signedOut = view === null
  useEffect(() => {
    if (signedOut) return
    look()
    const timer = setInterval(() => AppState.currentState !== 'background' && look(), EVERY)
    const back = AppState.addEventListener('change', (s) => s === 'active' && look())
    return () => {
      clearInterval(timer)
      back.remove()
    }
  }, [look, signedOut])

  /** Sends something and shows what the server answers. Throws an ApiError with the reason if it says no. */
  const send = useCallback(
    async (path: string, body: object) => {
      try {
        show(await api<DriverView>(path, body))
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) show(null)
        throw e
      }
    },
    [show],
  )
  const enter = useCallback(
    async (path: string, body: object) => {
      await api(path, body)
      show(await api<DriverView>(''))
    },
    [show],
  )

  const actions = useMemo(
    () => ({
      signIn: (login: string, password: string) => enter('/login', { login, password }),
      signUp: (s: SignUp) => enter('/signup', s),
      /** Makes the account once the 6-digit code from the text message is right. */
      register: (f: RegisterForm, code: string) => enter('/register/finish', { ...f, code }),
      signInWithCode: (phone: string, code: string) => enter('/login/code', { phone, code }),
      /** Asks Grab to check this driver. Nothing goes to Grab staff before this. */
      ask: () => send('/ask', {}),
      resend: (s: Omit<SignUp, 'password' | 'phone'>) => send('/profile', s),
      applyLoan: (productId: string, model: string, term: number) => send('/apply', { plan: 'loan', productId, modelId: model, term, consent: true }),
      applyOffer: (plan: 'rent' | 'rtb', model: string) => send('/apply', { plan, modelId: model, consent: true }),
      cancel: (id: string) => send('/cancel', { id }),
      changePassword: (current: string, password: string) => api('/password', { current, password }),
      signOut: async () => {
        await api('/logout', {})
        nav.tab('index')
        setKind(null)
        setModelId(null)
        show(null)
      },
    }),
    [enter, send, show],
  )

  // Which EV the driver looks at: first the kind they drive today, if someone offers it
  const models = view?.models ?? []
  const kinds = (['tuk-tuk', 'moto', 'car'] as const).filter((k) => models.some((m) => m.kind === k))
  const mine = view ? KIND[view.profile.vehicle] : 'tuk-tuk'
  const shown = kind && kinds.includes(kind) ? kind : kinds.includes(mine) ? mine : (kinds[0] ?? mine)
  const ofKind = models.filter((m) => m.kind === shown)
  const model = ofKind.find((m) => m.id === modelId) ?? ofKind[0]

  // The newest thing Grab, the bank or the maker did, and the newest one the driver has seen in the Inbox
  const checkedAt = view?.profile.record?.checkedAt
  const news = [...(checkedAt ? [checkedAt] : []), ...(view?.requests ?? []).flatMap((r) => r.events.filter((e) => !OWN.includes(e.status)).map((e) => e.at))]
  const latest = news.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a), news[0] ?? '')
  const seenKey = view?.profile.grabDriverId ? `inbox-seen-${view.profile.grabDriverId}` : null
  const [seen, setSeen] = useState<{ key: string; at: string } | null>(null)
  useEffect(() => {
    if (seenKey) AsyncStorage.getItem(seenKey).then((at) => setSeen({ key: seenKey, at: at ?? '' }))
  }, [seenKey])
  const hasNews = !!latest && !!seen && seen.key === seenKey && (!seen.at || Date.parse(latest) > Date.parse(seen.at))
  const sawNews = useCallback(() => {
    if (!seenKey || !latest) return
    setSeen({ key: seenKey, at: latest })
    AsyncStorage.setItem(seenKey, latest)
  }, [seenKey, latest])

  return { view, offline, look, hasNews, sawNews, kinds, kind: shown, setKind, ofKind, model, setModelId, ...actions }
}

const Store = createContext<ReturnType<typeof useAccount> | null>(null)

export function DriverProvider({ children }: { children: ReactNode }) {
  return <Store.Provider value={useAccount()}>{children}</Store.Provider>
}

export function useDriver() {
  const s = useContext(Store)
  if (!s) throw new Error('useDriver must be used inside DriverProvider')
  return s
}

/** The signed-in driver's data. `record` is null until Grab has checked the account. Only for pages behind the sign-in (see app/_layout.tsx). */
export function useView() {
  const { view } = useDriver()
  if (!view) throw new Error('This page needs a sign-in')
  return { ...view, record: view.profile.record }
}

/** The same for a driver Grab has checked. Only for pages inside CheckedOnly. */
export function useCheckedView() {
  const { record, ...view } = useView()
  if (!record) throw new Error('This page needs a checked account')
  return { ...view, record }
}
