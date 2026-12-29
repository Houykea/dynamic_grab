// Keeps the driver's trips, wallet, charging, bookings and chats on the server (backend/server/activity.mjs).
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { MOCK } from '@/data/sample'
import { api } from './api'

type Setters<T> = { [K in keyof T]: Dispatch<SetStateAction<T[K]>> }

/** Saves run one after another, so an older one never lands on a newer one. */
let queue: Promise<unknown> = Promise.resolve()
const save = (state: object | null) => (queue = queue.then(() => api('/activity', { state })).catch(() => {}))

export const clearActivity = async () => {
  if (!MOCK) await save(null)
}

/** Fills the app with what was saved, then saves every change. Nothing is saved before the first answer. */
export function useSaved<T extends object>(state: T, set: Setters<T>) {
  const [loaded, setLoaded] = useState(false)
  const last = useRef('')
  const setters = useRef(set)
  setters.current = set
  const text = JSON.stringify(state)

  useEffect(() => {
    if (MOCK) return
    let stop = false
    let timer: ReturnType<typeof setTimeout>
    const load = () =>
      api<{ state: Partial<T> | null }>('/activity').then(
        ({ state: saved }) => {
          if (stop) return
          for (const key of Object.keys(saved ?? {}) as (keyof T)[]) setters.current[key]?.(saved![key] as T[keyof T])
          setLoaded(true)
        },
        () => {
          if (!stop) timer = setTimeout(load, 5000)
        },
      )
    load()
    return () => {
      stop = true
      clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    if (!loaded || text === last.current) return
    const timer = setTimeout(() => {
      last.current = text
      save(JSON.parse(text))
    }, 400)
    return () => clearTimeout(timer)
  }, [loaded, text])
}
