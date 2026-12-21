import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { DB_KEY, DB_VERSION, seed } from './data'
import type { DB, Driver, Partner } from './data'
import { callApi, partnerToSave, readLink, sendLink, withLink } from './api'
import type { ApiAction, Link, Method } from './api'

const ME_KEY = 'gp-me'

type Ctx = {
  db: DB
  /** Apply a change to a copy of the data, then save. Optional toast message. */
  mutate: (recipe: (draft: DB) => void, toast?: string) => void
  me: Partner | null
  signIn: (partnerId: string) => void
  signOut: () => void
  toast: (msg: string) => void
  reset: () => void
  /** The partner API and its Postgres. Not connected = the portal works on sample data. */
  api: {
    /** The first answer for this account has not come yet. */
    loading: boolean
    connected: boolean
    error?: string
    busy: boolean
    /** Does something in the partner API or its database. False when it was refused; the reason is shown. */
    act: (msg: ApiAction, toast?: string) => Promise<boolean>
    /** One documented call (partner-api/API.md) as the signed-in partner, or as another one for Grab. Throws ApiCallError. */
    call: <T>(method: Method, path: string, body?: object, as?: string) => Promise<T>
    /** This partner is approved in the API, so its test key works. */
    ready: (partnerId: string) => boolean
  }
}

const PortalCtx = createContext<Ctx | null>(null)

const API = '/api/db'

/** Both sides changed the data: keep this page's changes, plus the newest copy of each driver and every charging session. */
function merge(mine: DB, theirs: DB): DB {
  const next = structuredClone(mine)
  for (const d of theirs.drivers) {
    const i = next.drivers.findIndex((x) => x.id === d.id)
    if (i < 0) next.drivers.unshift(d)
    else if (d.updatedAt > next.drivers[i].updatedAt) next.drivers[i] = d
  }
  const have = new Set(next.sessions.map((s) => s.id))
  next.sessions.push(...theirs.sessions.filter((s) => !have.has(s.id)))
  return next
}

function load(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) {
      const db = JSON.parse(raw) as DB
      if (db.version === DB_VERSION) return db
    }
  } catch {
    /* fall through to fresh seed */
  }
  return seed()
}

export function PortalProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(load)
  const [meId, setMeId] = useState<string | null>(() => localStorage.getItem(ME_KEY))
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([])
  const nextId = useRef(1)
  const [link, setLink] = useState<Link | null>(null)
  const [linkFor, setLinkFor] = useState<string | null | undefined>(undefined) // the account the first answer was for
  const [acting, setActing] = useState(0)

  useEffect(() => {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
  }, [db])

  // Shared with the phone app through this website's server (vite.config.ts)
  const rev = useRef(0)
  const synced = useRef<DB | null>(null) // the copy the server has
  const busy = useRef(false)
  const [started, setStarted] = useState(false)
  const [kick, setKick] = useState(0) // push again once the last push is back
  useEffect(() => {
    const adopt = (server: { rev: number; db: DB }) => {
      rev.current = server.rev
      synced.current = server.db
      setDb(server.db)
    }
    const pull = async () => {
      if (busy.current) return
      try {
        const server = await (await fetch(API)).json()
        if (server.db?.version === DB_VERSION && server.rev !== rev.current) adopt(server)
      } catch {
        /* server not reachable: keep working on this copy */
      }
      setStarted(true)
    }
    pull()
    const timer = setInterval(pull, 2000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!started || busy.current || db === synced.current) return
    busy.current = true
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ baseRev: rev.current, db }) })
      .then(async (r) => {
        const answer = await r.json()
        if (r.status === 409) {
          // The phone app changed something meanwhile: keep both
          rev.current = answer.rev
          synced.current = answer.db
          // Data from an older version of the portal is replaced, not mixed in
          setDb(answer.db.version === DB_VERSION ? merge(db, answer.db) : { ...db })
        } else if (r.ok) {
          rev.current = answer.rev
          synced.current = db
        }
      })
      .then(
        () => {
          busy.current = false
          setKick((k) => k + 1)
        },
        () => (busy.current = false), // server not reachable: try again with the next change
      )
  }, [db, started, kick])

  // The driver app (another tab) counts promotion leads in the same storage: pick them up live
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === DB_KEY && e.newValue) setDb(load())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const toast = useCallback((msg: string) => {
    const id = nextId.current++
    setToasts((t) => [...t, { id, msg }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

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

  // The partner API: read it again every 2 seconds, so a call from anywhere shows up here
  const showLink = useCallback((next: Link) => {
    setLink((prev) => {
      // It stopped answering: keep showing the last data and say so
      const now = !next.connected && prev?.connected ? { ...prev, error: next.error || 'The partner API stopped answering.' } : next
      return JSON.stringify(now) === JSON.stringify(prev) ? prev : now
    })
  }, [])
  useEffect(() => {
    let stop = false
    const pull = async () => {
      const next = await readLink(meId)
      if (stop) return
      showLink(next)
      setLinkFor(meId)
    }
    pull()
    const timer = setInterval(pull, 2000)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [meId, showLink])
  const act = useCallback(
    async (msg: ApiAction, done?: string) => {
      setActing((n) => n + 1)
      try {
        showLink(await sendLink(msg))
        if (done) toast(done)
        return true
      } catch (e) {
        toast(e instanceof Error ? e.message : 'The partner API is not answering.')
        return false
      } finally {
        setActing((n) => n - 1)
      }
    },
    [showLink, toast],
  )
  const call = useCallback(
    async <T,>(method: Method, path: string, body?: object, as = meId): Promise<T> => {
      if (method !== 'GET') setActing((n) => n + 1)
      try {
        const { result, link: next } = await callApi<T>(as ?? '', method, path, body)
        if (next && as === meId) showLink(next)
        return result
      } finally {
        if (method !== 'GET') setActing((n) => n - 1)
      }
    },
    [meId, showLink],
  )
  // Registered, joined the sandbox, went live: each step in the portal is saved in Postgres too
  const saving = useRef(false)
  useEffect(() => {
    const todo = link?.error ? null : partnerToSave(db, link)
    if (!todo || saving.current) return
    saving.current = true
    sendLink(todo)
      .then(showLink, () => {})
      .finally(() => (saving.current = false))
  }, [db, link, showLink])

  const signIn = (id: string) => {
    localStorage.setItem(ME_KEY, id)
    setMeId(id)
  }
  const signOut = () => {
    localStorage.removeItem(ME_KEY)
    setMeId(null)
  }
  const reset = () => {
    setDb(seed())
    if (link?.connected) act({ action: 'reset' }, 'Demo data reset')
    else toast('Demo data reset')
  }

  const shown = useMemo(() => withLink(db, link, meId), [db, link, meId])
  const me = shown.partners.find((p) => p.id === meId) ?? null
  const api = { loading: !link || linkFor !== meId, connected: !!link?.connected, error: link?.error, busy: acting > 0, act, call, ready: (id: string) => !!link?.connected && !!link.partners?.[id]?.approved }

  return (
    <PortalCtx.Provider value={{ db: shown, mutate, me, signIn, signOut, toast, reset, api }}>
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

/** Move a driver along the relay and log who did it. */
// eslint-disable-next-line react-refresh/only-export-components
export function logEvent(d: Driver, by: string, text: string) {
  const at = new Date().toISOString()
  d.events.push({ at, by, text })
  d.updatedAt = at
}
