/**
 * Guided demo: the whole story, end to end, in the order it happens.
 * Grab registers a new bank → the bank accepts the invite → passes the sandbox → Grab lets it go live
 * → Grab sends it a driver → the bank approves the loan → the maker hands the EV over → the driver is on the road.
 */
import { useSyncExternalStore } from 'react'
import type { DB } from './data'
import { modelOf } from './data'
import { isSandbox } from './api'
import { inviteLink, statusOf } from './onboard'

/** `npm run demo`: adds the guided demo, sample-fill buttons and data reset. The normal portal has none of them. */
export const DEMO = import.meta.env.MODE === 'demo'

export type DemoStep = {
  who: string
  title: string
  hint: string | ((db: DB, startedAt: string) => string)
  /** The account and page this step happens on. */
  as: (db: DB, startedAt: string) => string
  to: string | ((db: DB, startedAt: string) => string)
  /** True once the presenter did it. Steps without it are look-only. */
  done?: (db: DB, startedAt: string) => boolean
}

const since = (iso: string | undefined, startedAt: string) => !!iso && iso > startedAt
const statusById = (db: DB, id: string) => {
  const p = db.partners.find((x) => x.id === id)
  return p && statusOf(p)
}
/** The bank Grab registered during this demo; WB Finance (already in the sandbox) if that step was skipped. */
const FALLBACK_BANK = 'p-wbf'
const newBank = (db: DB, startedAt: string) =>
  db.partners
    .filter((p) => p.type === 'bank' && since(p.invite?.sentAt, startedAt))
    .sort((a, b) => b.invite!.sentAt.localeCompare(a.invite!.sentAt))[0]
const bankId = (db: DB, at: string) => newBank(db, at)?.id ?? FALLBACK_BANK
const bankName = (db: DB, at: string) => db.partners.find((p) => p.id === bankId(db, at))?.name ?? 'the new bank'
/** The driver whose loan was approved most recently during this demo. */
const justApproved = (db: DB, startedAt: string) =>
  db.drivers
    .filter((d) => !isSandbox(d) && d.stage !== 'declined' && since(d.loan?.decidedAt, startedAt))
    .sort((a, b) => b.loan!.decidedAt!.localeCompare(a.loan!.decidedAt!))[0]
/** The driver Grab sent to the new bank during this demo. */
const sentToBank = (db: DB, at: string) => db.drivers.find((d) => d.bankId === bankId(db, at) && d.events.some((e) => e.by === 'Grab' && since(e.at, at) && e.text.startsWith('Pre-qualified')))

export const resolveTo = (s: DemoStep, db: DB, at: string) => (typeof s.to === 'string' ? s.to : s.to(db, at))

export const DEMO_STEPS: DemoStep[] = [
  {
    who: 'Grab',
    title: 'Register a new bank',
    hint: 'Pick Bank, type a company name, contact and work email, then “Register partner”.',
    as: () => 'p-grab',
    to: '/partner/app/onboarding/new',
    done: (db, at) => !!newBank(db, at),
  },
  {
    who: 'New bank',
    title: 'Accept the invite',
    hint: (db, at) => `${bankName(db, at)} opens the invite link and accepts it.`,
    as: (db, at) => bankId(db, at),
    to: (db, at) => {
      const p = db.partners.find((x) => x.id === bankId(db, at))
      return p?.invite && statusOf(p) === 'invited' ? new URL(inviteLink(p.invite.token)).pathname : '/partner/app/developers'
    },
    done: (db, at) => statusById(db, bankId(db, at)) !== 'invited',
  },
  {
    who: 'New bank',
    title: 'Pass the sandbox checks',
    hint: 'Click “Run remaining tests” (it makes the real sandbox calls), then “Request go-live”.',
    as: (db, at) => bankId(db, at),
    to: '/partner/app/developers',
    done: (db, at) => ['golive_requested', 'live'].includes(statusById(db, bankId(db, at)) ?? ''),
  },
  {
    who: 'Grab',
    title: 'Let the bank go live',
    hint: 'Check the tests and the offer drivers will see, then “Issue production key”.',
    as: () => 'p-grab',
    to: (db, at) => '/partner/app/onboarding/' + bankId(db, at),
    done: (db, at) => statusById(db, bankId(db, at)) === 'live',
  },
  {
    who: 'Grab',
    title: 'Send a driver to the bank',
    hint: (db, at) => `Open a driver who wants a loan, choose ${bankName(db, at)}, then “Pre-qualify and send to bank”.`,
    as: () => 'p-grab',
    to: '/partner/app/drivers?leg=grab',
    done: (db, at) => !!sentToBank(db, at),
  },
  {
    who: 'New bank',
    title: 'Approve the loan',
    hint: (db, at) => `Pick ${sentToBank(db, at)?.name ?? 'the new application'}, check the income report, set the rate and payout date, then “Approve”.`,
    as: (db, at) => bankId(db, at),
    to: '/partner/app/dashboard',
    done: (db, at) => !!justApproved(db, at),
  },
  {
    who: 'EV maker',
    title: 'Hand over the EV',
    hint: (db, at) => `${justApproved(db, at)?.name ?? 'The driver'} is under Approved: “Mark ordered”, “Start preparing”, “Mark ready”, then “Record handover”.`,
    // The maker of the EV that was just approved, so its order is on the board
    as: (db, at) => {
      const d = justApproved(db, at)
      return d ? modelOf(d.modelId).maker : 'p-oinion'
    },
    to: '/partner/app/dashboard',
    done: (db, at) => db.drivers.some((d) => !isSandbox(d) && d.stage === 'active' && since(d.updatedAt, at)),
  },
  {
    who: 'Grab',
    title: 'The driver is on the road',
    hint: 'Open the driver to see the whole history, from the loan request to the handover.',
    as: () => 'p-grab',
    to: '/partner/app/drivers?leg=charge',
  },
]

/* ---------------- where the presenter is (kept over a page reload) ---------------- */
export type DemoState = { step: number; startedAt: string } | null
const KEY = 'gp-demo'

function read(): DemoState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as DemoState
    return s && DEMO_STEPS[s.step] ? s : null
  } catch {
    return null
  }
}
let state = read()
const listeners = new Set<() => void>()

export function setDemo(next: DemoState) {
  state = next
  if (next) localStorage.setItem(KEY, JSON.stringify(next))
  else localStorage.removeItem(KEY)
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
export const useDemo = () => useSyncExternalStore(subscribe, () => state)
