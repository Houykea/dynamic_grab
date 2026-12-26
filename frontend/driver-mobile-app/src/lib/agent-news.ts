// What the agent has to tell the driver: every answer from Grab, the bank or the EV maker since they last opened the agent.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { newsOf } from '@/screens/inbox'
import { useView } from './store'

/** Up to when each driver has seen it, by phone number. The bubble and the agent's page share it. */
let seen: Record<string, string> = {}
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
const set = (phone: string, at: string) => {
  seen = { ...seen, [phone]: at }
  listeners.forEach((l) => l())
}

export function useAgentNews() {
  const { requests, record, profile } = useView()
  const { phone } = profile
  const key = `agent-seen-${phone}`
  const all = useSyncExternalStore(subscribe, () => seen, () => seen)
  const until = all[phone]
  useEffect(() => {
    if (until) return
    AsyncStorage.getItem(key).then((at) => {
      if (at) return set(phone, at)
      // The first time: only what happens from now on is news
      const now = new Date().toISOString()
      AsyncStorage.setItem(key, now)
      set(phone, now)
    })
  }, [key, phone, until])

  const unread = useMemo(() => (until ? newsOf({ requests, record }).filter((n) => !n.own && Date.parse(n.at) > Date.parse(until)) : []), [requests, record, until])
  const markSeen = useCallback(() => {
    const now = new Date().toISOString()
    AsyncStorage.setItem(key, now)
    set(phone, now)
  }, [key, phone])
  return { unread, markSeen }
}
