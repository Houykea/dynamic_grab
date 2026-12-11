import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { DB_KEY, DB_VERSION, seed } from './data'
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

  useEffect(() => {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
  }, [db])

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
    toast('Demo data reset')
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
