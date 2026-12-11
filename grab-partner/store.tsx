import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { DB_KEY, DB_VERSION, DEFAULT_SETTINGS, PARTNERS, seed } from './data'
import type { DB, Driver, Partner } from './data'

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
}

const PortalCtx = createContext<Ctx | null>(null)

// The Grab website's server (port 5180) holds the shared data, so this copy, the website and the phone app stay in step
const API = `http://${location.hostname}:5180/api/db`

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
      if (db.version === DB_VERSION && db.settings) return db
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
      // Data started by the pushed website spells the maker "Oinion", has UnifyCharge as the only charging partner
      // and no Grab settings: show ONiON, make Charge+ the charging partner, list UnifyCharge too, add the settings
      const text = JSON.stringify(server.db)
      const old = /Oinion|UnifyCharge/.test(text) && !text.includes('"p-unify"')
      if (!old && server.db.settings) return setDb(server.db)
      const fixed: DB = JSON.parse(
        old
          ? text
              .replaceAll('Oinion', 'ONiON')
              .replaceAll('"initials":"OI"', '"initials":"ON"')
              .replaceAll('unifycharge.example', 'chargeplus.example')
              .replaceAll('UnifyCharge', 'Charge+')
              .replace('"name":"Charge+","type":"charging","initials":"U"', '"name":"Charge+","type":"charging","initials":"C+"')
          : text,
      )
      fixed.settings = { ...DEFAULT_SETTINGS, ...fixed.settings }
      const unify = PARTNERS.find((x) => x.id === 'p-unify')
      if (unify && !fixed.partners.some((x) => x.id === unify.id)) fixed.partners.splice(fixed.partners.length - 1, 0, unify)
      // some of the drivers already linked are with UnifyCharge
      if (old)
        fixed.drivers
          .filter((d) => d.stage === 'linked' && !d.chargeId && d.id !== 'D-APP')
          .forEach((d, i) => {
            d.chargeId = i % 3 === 2 ? 'p-unify' : 'p-uc'
            if (d.chargeId === 'p-unify' && d.ucAccount) d.ucAccount = d.ucAccount.replace(/^U-/, 'UC-')
          })
      setDb(fixed)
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
          setDb(merge(db, answer.db))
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
    toast('Data reset')
  }

  const me = db.partners.find((p) => p.id === meId) ?? null

  return (
    <PortalCtx.Provider value={{ db, mutate, me, signIn, signOut, toast, reset }}>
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
