import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { EMPTY } from './data'
import type { DB, Partner } from './data'
import { ApiCallError, OTHER_ACCOUNT, callApi, headers, server, setAccount, withLink } from './api'
import type { Link, Method, Session } from './api'

type Ctx = {
  db: DB
  /** Apply a change to a copy of the data, then save. Optional toast message. */
  mutate: (recipe: (draft: DB) => void, toast?: string) => void
  /** Who is signed in. undefined = still asking the server. */
  session: Session | null | undefined
  /** The company this account works for. */
  me: Partner | null
  signIn: (s: Session) => void
  signOut: () => Promise<void>
  /** Another tab signed in as someone else: the sentence that says so. This page is on hold until that is solved. */
  other: string | null
  toast: (msg: string) => void
  /** Grab only: new drivers to check. */
  signups: number
  /** The partner API. */
  api: {
    /** The first answer for this account has not come yet. */
    loading: boolean
    connected: boolean
    error?: string
    busy: boolean
    /** A new test key. The old one stops working. */
    newKey: () => Promise<void>
    /** One documented call (backend/API.md) as the signed-in partner, or to read as another one for Grab. Throws ApiCallError. */
    call: <T>(method: Method, path: string, body?: object, as?: string) => Promise<T>
    /** Enters or removes a payment this partner received. Throws ApiCallError. */
    payment: (path: '' | '/remove', body: object) => Promise<void>
    /** This partner is approved in the API, so its key works. */
    ready: (partnerId: string) => boolean
  }
}

const PortalCtx = createContext<Ctx | null>(null)

/** Both sides changed the data: keep this page's changes to each partner, and the newest of everything else. */
function merge(base: DB, mine: DB, theirs: DB): DB {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  const partners = theirs.partners.map((t) => {
    const b = base.partners.find((p) => p.id === t.id)
    const m = mine.partners.find((p) => p.id === t.id)
    if (!b || !m) return t
    const next: Record<string, unknown> = { ...t }
    for (const k of new Set([...Object.keys(m), ...Object.keys(b)]) as Set<keyof Partner>) if (!same(m[k], b[k])) next[k] = m[k]
    return next as Partner
  })
  return { ...theirs, partners: [...partners, ...mine.partners.filter((m) => !theirs.partners.some((t) => t.id === m.id) && !base.partners.some((b) => b.id === m.id))] }
}

export function PortalProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(EMPTY)
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const who = session?.login ?? null
  const meId = session?.partnerId ?? null
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([])
  const nextId = useRef(1)
  const [link, setLink] = useState<Link | null>(null)
  const [acting, setActing] = useState(0)

  const toast = useCallback((msg: string) => {
    const id = nextId.current++
    setToasts((t) => [...t, { id, msg }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  const [other, setOther] = useState<string | null>(null)
  const start = useCallback((s: Session | null) => {
    setAccount(s?.login)
    setOther(null)
    setSession(s)
  }, [])
  const forget = useCallback(() => {
    setDb(EMPTY)
    setLink(null)
    start(null)
  }, [start])
  const signIn = useCallback(
    (s: Session) => {
      if (s.login !== who) {
        // Nothing of the account before stays on the page
        setDb(EMPTY)
        setLink(null)
      }
      start(s)
    },
    [who, start],
  )
  /** The sign-in ended or changed in another tab. */
  const lost = useCallback(
    (e: unknown) => {
      if (!(e instanceof ApiCallError)) return false
      if (e.status === 401) forget()
      else if (e.code === OTHER_ACCOUNT) setOther(e.message)
      else return false
      return true
    },
    [forget],
  )
  useEffect(() => {
    server<{ me: Session | null }>('/me').then(
      // A driver's sign-in on this browser is for the driver app only
      ({ me }) => start(me && me.role !== 'driver' ? me : null),
      () => start(null),
    )
  }, [start])

  const rev = useRef(0)
  const synced = useRef<DB>(EMPTY) // the copy the server has
  const busy = useRef(false)
  const [started, setStarted] = useState(false)
  const [kick, setKick] = useState(0) // push again once the last push is back
  useEffect(() => {
    if (!who) return
    let stop = false
    const pull = async () => {
      if (busy.current) return
      try {
        const now = await server<{ rev: number; db: DB }>('/portal')
        if (stop || busy.current) return
        setOther(null)
        if (now.rev !== rev.current) {
          rev.current = now.rev
          const base = synced.current
          synced.current = now.db
          // A change made here that is not sent yet stays
          setDb((mine) => (mine === base ? now.db : merge(base, mine, now.db)))
        }
        setStarted(true)
      } catch (e) {
        if (!stop) lost(e)
      }
    }
    pull()
    const timer = setInterval(pull, 2500)
    window.addEventListener('focus', pull) // browsers slow the timer of a hidden tab down
    return () => {
      stop = true
      clearInterval(timer)
      window.removeEventListener('focus', pull)
      rev.current = 0
      synced.current = EMPTY
      setStarted(false)
    }
  }, [who, lost])
  useEffect(() => {
    if (!who || !started || busy.current || db === synced.current) return
    busy.current = true
    const sent = db
    fetch('/api/portal', { method: 'POST', headers: headers(true), body: JSON.stringify({ baseRev: rev.current, db: { partners: db.partners } }) })
      .then(async (r) => {
        const answer = await r.json()
        if (!r.ok && (r.status !== 409 || answer?.code)) {
          // Refused: go back to what the server has
          setDb(synced.current)
          if (lost(new ApiCallError(answer?.error, answer?.code, r.status))) return setToasts([])
          return toast(answer?.error ?? 'Not saved. Try again.')
        }
        const base = r.ok ? sent : synced.current
        rev.current = answer.rev
        synced.current = answer.db
        setDb((mine) => (r.ok && mine === sent ? answer.db : merge(base, mine, answer.db)))
      })
      .catch(() => {}) // no answer: the next change or the timer tries again
      .finally(() => {
        busy.current = false
        setTimeout(() => setKick((k) => k + 1), 300)
      })
  }, [db, started, kick, who, toast, lost])

  const mutate = useCallback<Ctx['mutate']>(
    (recipe, msg) => {
      setDb((prev) => {
        const draft = structuredClone(prev)
        recipe(draft)
        return draft
      })
      if (msg) toast(msg)
    },
    [toast],
  )

  // The partner API: read it again every 2.5 seconds, so a call from anywhere shows up here
  const showLink = useCallback((next: Link) => setLink((prev) => (JSON.stringify(next) === JSON.stringify(prev) ? prev : next)), [])
  useEffect(() => {
    if (!who) return
    let stop = false
    const pull = async () => {
      try {
        const next = await server<Link>('/partner')
        if (!stop) showLink(next)
      } catch (e) {
        if (stop) return
        if (lost(e)) return
        // Keep showing the last data and say so
        const error = e instanceof Error ? e.message : 'No connection right now. Try again soon.'
        setLink((prev) => ({ ...(prev ?? { connected: false }), error }))
      }
    }
    pull()
    const timer = setInterval(pull, 2500)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [who, showLink, lost])
  const call = useCallback(
    async <T,>(method: Method, path: string, body?: object, as = meId): Promise<T> => {
      if (method !== 'GET') setActing((n) => n + 1)
      try {
        const { result, link: next } = await callApi<T>(as ?? '', method, path, body)
        if (next) showLink(next)
        return result
      } finally {
        if (method !== 'GET') setActing((n) => n - 1)
      }
    },
    [meId, showLink],
  )
  const newKey = useCallback(async () => {
    try {
      showLink(await server<Link>('/partner/key', {}))
      toast('New test key. The old one stops working now.')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No new key was made.')
    }
  }, [showLink, toast])

  const payment = useCallback(async (path: '' | '/remove', body: object) => showLink(await server<Link>('/partner/payment' + path, body)), [showLink])

  const signOut = async () => {
    await server('/logout', {}).catch(() => {})
    forget()
  }

  const shown = useMemo(() => withLink(db, link, meId), [db, link, meId])
  const me = shown.partners.find((p) => p.id === meId) ?? null
  const api = { loading: !link, connected: !!link?.connected, error: link?.error, busy: acting > 0, newKey, call, payment, ready: (id: string) => !!link?.partners?.[id]?.approved }

  return (
    <PortalCtx.Provider value={{ db: shown, mutate, session, me, signIn, signOut, other, toast, signups: link?.signups ?? 0, api }}>
      {children}
      <div className="gp-toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="gp-toast">
            {t.msg}
          </div>
        ))}
      </div>
    </PortalCtx.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePortal() {
  const c = useContext(PortalCtx)
  if (!c) throw new Error('usePortal must be used inside PortalProvider')
  return c
}
