/** What the portal knows: partners (kept by the server) and applications (from the partner API, see api.ts). */
import type { ApiKey, PartnerStatus } from './onboard'
import type { ApiApplication, ApiStatus } from './api'

export type PartnerType = 'bank' | 'oem' | 'admin'
export type Note = { at: string; by: string; text: string }

export type Partner = {
  id: string
  name: string
  type: PartnerType
  initials: string
  since: string
  contact: string
  email: string
  phone?: string
  /* API onboarding: Grab registers the partner, the partner connects through the API. */
  status?: PartnerStatus // none = live from the start
  invite?: { token: string; sentAt: string; expires: string; acceptedAt?: string; email?: 'sent' | 'failed' } // email: none = the server does not send emails
  keys?: ApiKey[]
  webhookUrl?: string
  checks?: Record<string, string> // go-live check id -> when it passed in the sandbox
  goLive?: { requestedAt?: string; decidedAt?: string; note?: string }
  log?: Note[] // who did what, when
}

export const TYPE_LABEL: Record<PartnerType, string> = { bank: 'Bank', oem: 'EV maker', admin: 'Grab' }
export const LOAN_RATES = { min: 5, max: 10 }

/* ---------------- drivers' requests, moving from partner to partner ---------------- */
export type Plan = 'loan' | 'rent' | 'rtb'
export const PLAN_LABEL: Record<Plan, string> = { loan: 'Loan', rent: 'Rental', rtb: 'Rent to buy' }
export type Stage = 'bank_review' | 'maker_review' | 'declined' | 'ordered' | 'prep' | 'ready' | 'active'

/** The four legs of the journey and who carries each. */
export const LEGS = [
  { id: 'grab', label: 'Grab', verb: 'Checks the driver' },
  { id: 'bank', label: 'Bank', verb: 'Gives the loan' },
  { id: 'maker', label: 'EV maker', verb: 'Gives the EV to the driver' },
  { id: 'charge', label: 'Driving', verb: 'The driver works with the EV' },
] as const

/** One request of one driver. */
export type Driver = {
  id: string // the application's id
  driverId: string // the driver's Grab ID
  api: ApiApplication
  status: ApiStatus
  stage: Stage
  plan: Plan
  name: string
  phone: string
  area: string
  bankId?: string
  makerId: string
  updatedAt: string
  events: Note[]
}

export type DB = { version: number; partners: Partner[]; drivers: Driver[] }
export const EMPTY: DB = { version: 0, partners: [], drivers: [] }

/* ---------------- helpers ---------------- */
export const partnerName = (db: Pick<DB, 'partners'>, id?: string) => db.partners.find((p) => p.id === id)?.name ?? '–'
export const usd = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
export const usd2 = (n: number) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const ago = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return Math.floor(s / 60) + ' min ago'
  if (s < 86400) return Math.floor(s / 3600) + ' h ago'
  const d = Math.floor(s / 86400)
  return d === 1 ? 'yesterday' : d + ' days ago'
}
export const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
export const dayTime = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
