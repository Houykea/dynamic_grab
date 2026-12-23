import { useCallback, useEffect, useState } from 'react'
import { usePortal } from './store'
import { ApiCallError } from './api'

/** The API's own sentence, with its status and code when it gave one. */
export const sayError = (e: unknown) => {
  if (e instanceof ApiCallError && e.status) return `${e.message} (${[e.status, e.code].filter(Boolean).join(' ')})`
  return e instanceof Error ? e.message : 'No connection right now. Try again soon.'
}

/** Reads one GET call of the partner API. `path` null = nothing to read yet. `as` = another partner, for Grab's pages. */
export function useApi<T>(path: string | null, as?: string) {
  const { api, me } = usePortal()
  const { call, ready } = api
  const who = as ?? me?.id ?? ''
  const on = !!path && ready(who)
  const key = on ? who + ' ' + path : ''
  const [got, setGot] = useState<{ key: string; data?: T; error?: string }>({ key: '' })
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!key) return
    let stop = false
    call<T>('GET', path!, undefined, who).then(
      (data) => !stop && setGot({ key, data }),
      (e) => !stop && setGot({ key, error: sayError(e) }),
    )
    return () => {
      stop = true
    }
  }, [key, path, who, call, n])
  const mine = got.key === key
  const reload = useCallback(() => setN((x) => x + 1), [])
  return { data: mine ? got.data : undefined, error: mine ? got.error : undefined, loading: on && !mine, reload }
}

/** Runs a change and keeps the API's own words when it is refused. */
export function useSend() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async (work: () => Promise<unknown>) => {
    setBusy(true)
    setError('')
    try {
      await work()
      return true
    } catch (e) {
      setError(sayError(e))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, send }
}
