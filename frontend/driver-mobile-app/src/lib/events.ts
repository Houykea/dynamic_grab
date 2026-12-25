// What a tester did in the app, for the test panel next to the phone (components/test-controls.tsx).
// Kept in memory only: nothing here is sent anywhere.
import { useSyncExternalStore } from 'react'

export type AppEvent = { at: number; name: string; detail?: string }

/** The registration, step by step. The panel counts how many of these have happened. */
export const STEPS: [event: string, label: string][] = [
  ['welcome_viewed', 'Welcome'],
  ['account_chosen', 'Account chosen'],
  ['details_submitted', 'Details sent'],
  ['code_entered', 'Code entered'],
  ['registered', 'Registered'],
  ['home_reached', 'Home reached'],
]

type State = {
  events: AppEvent[]
  startedAt: number
  /** Goes up when the tester starts over, so the sign-in flow starts again from the welcome page. */
  epoch: number
  /** The text message the demo server "sent". There is no SMS provider yet. */
  sms: { code: string; phone: string; at: number } | null
  reminder: { kind: 'push' | 'chat'; at: number } | null
}

let state: State = { events: [{ at: Date.now(), name: 'session_started' }], startedAt: Date.now(), epoch: 0, sms: null, reminder: null }
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

export const track = (name: string, detail?: string) => set({ events: [{ at: Date.now(), name, detail }, ...state.events].slice(0, 200) })
export const showSms = (code: string, phone: string) => set({ sms: { code, phone, at: Date.now() } })
export const dismissSms = () => set({ sms: null })
export const sendReminder = (kind: 'push' | 'chat') => {
  set({ reminder: { kind, at: Date.now() } })
  track('reminder_sent', kind)
}
export const dismissReminder = () => set({ reminder: null })
export const clearLog = () => set({ events: [] })
/** Starts the registration over. The log stays, but the steps count from now. */
export const restart = () => set({ startedAt: Date.now(), epoch: state.epoch + 1, sms: null, reminder: null })

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
export const useTestState = () => useSyncExternalStore(subscribe, () => state, () => state)

/** How far the tester got since the last start. */
export function progress(all: AppEvent[], startedAt: number) {
  const events = all.filter((e) => e.at >= startedAt)
  const seen = new Set(events.map((e) => e.name))
  const done = STEPS.filter(([name]) => seen.has(name)).length
  const end = events.find((e) => e.name === 'registered')
  const count = (name: string) => events.filter((e) => e.name === name).length
  return {
    done,
    finished: seen.has('registered'),
    seconds: end ? Math.round((end.at - startedAt) / 1000) : null,
    skips: count('step_skipped'),
    helpOpens: count('help_opened'),
    cancels: count('auth_cancelled'),
  }
}
