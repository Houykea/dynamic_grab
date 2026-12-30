/** The server's /api routes and the partner API, seen from the portal. Keys and rules stay on the server. */
import type { DB, Driver, Note, Stage } from './data'
import { partnerName } from './data'
import { isApiType } from './onboard'

export type ApiStatus = 'draft' | 'sent_to_bank' | 'sent_to_maker' | 'bank_review' | 'approved' | 'rejected' | 'ordered' | 'preparing' | 'ready' | 'handed_over' | 'cancelled'

/** The statuses of GET /v1/applications?status=, in the order they happen. */
export const API_STATUSES: Exclude<ApiStatus, 'draft'>[] = ['sent_to_bank', 'bank_review', 'sent_to_maker', 'approved', 'ordered', 'preparing', 'ready', 'handed_over', 'rejected', 'cancelled']
export const API_STATUS_LABEL: Record<ApiStatus, string> = {
  draft: 'Draft',
  sent_to_bank: 'Sent to bank',
  bank_review: 'Bank is checking',
  sent_to_maker: 'Sent to EV maker',
  approved: 'Approved',
  ordered: 'Ordered',
  preparing: 'Getting ready',
  ready: 'Ready',
  handed_over: 'Given to driver',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}
export const API_STATUS_TONE: Record<ApiStatus, 'grey' | 'blue' | 'amber' | 'green' | 'red'> = {
  draft: 'grey', sent_to_bank: 'blue', bank_review: 'amber', sent_to_maker: 'blue', approved: 'green', ordered: 'amber', preparing: 'amber', ready: 'blue', handed_over: 'green', rejected: 'red', cancelled: 'grey',
}
export type VehicleType = 'moto' | 'tuktuk' | 'car'
export const VEHICLE_LABEL: Record<VehicleType, string> = { moto: 'Moto', tuktuk: 'Tuk-tuk', car: 'Car' }

/** One application as GET /v1/applications returns it, plus the portal's own ids for the same things. */
export type ApiApplication = {
  id: string
  plan: 'loan' | 'rent' | 'rtb'
  status: ApiStatus
  is_test: boolean
  driver: { full_name: string; phone: string; vehicle_type: VehicleType; province: string | null }
  income_report: { months_on_grab: number; trips_per_month: number; rating: number | null; practice: boolean; avg_monthly_earnings_usd?: number | null }
  loan: {
    product_id: string
    product_name: string
    bank_id: string
    bank_name: string
    amount_usd: number
    term_months: number
    daily_payment_usd: number | null
    offered_rate_pct: number | null
    payout_date: string | null
    /** When the driver signed at the bank */
    signed_on?: string | null
    decision_note: string | null
  } | null
  rent: { per_day_usd: number | null; days: number | null; months_to_own: number | null } | null
  ev_model: { id: string; model_name: string; vehicle_type: VehicleType; price_usd: number; maker_id: string; maker_name: string }
  decision_note: string | null
  handover: { handover_date: string; plate_number: string | null } | null
  /** Set when the driver gave a rented EV back */
  ended_on?: string | null
  /** The driver cancelled it, not the EV maker */
  driver_cancelled?: boolean
  /** What the driver paid since the handover. The portal adds it; it is not in the partner API. */
  repayment: Repayment | null
  created_at: string
  sent_at: string | null
  decided_at: string | null
  updated_at: string
  portal: { driverId: string; bankId?: string; makerId: string; steps: { status: ApiStatus; at: string }[] }
}

export type Repayment = {
  daily: number
  total: number | null // null for rent, which has no end
  paid: number
  left: number | null
  behind: number
  from: string // the handover
  today: string // in Cambodia
  payments: { id: number; date: string; amount: number; reference: string | null }[]
}

export type IncomeReport = {
  id: string
  months_on_grab: number
  trips_per_month: number
  avg_monthly_earnings_usd: number
  /** The last 6 full months, oldest first ("2026-11"). Fewer for a newer driver. */
  monthly_earnings?: { month: string; earnings_usd: number }[] | null
  rating: number | null
  source: string
  /** Made-up numbers, not the driver's real Grab record. */
  practice: boolean
  period_end: string | null
  created_at: string
  /** What the driver agreed to in the app before Grab shared the report. */
  consent?: { text: string; given_at: string; given_via: string } | null
}
export type LoanProduct = {
  id: string
  bank_id: string
  bank_name: string
  name: string
  rate_min_pct: number
  rate_max_pct: number
  term_months: number[]
  max_amount_usd: number
  min_months_on_grab: number
  min_monthly_earnings_usd: number
  documents_needed: string[]
  down_payment_pct: number
  max_share_pct: number
  min_rating: number
  answer_days: number | null
  min_amount_usd: number | null
  fee_pct: number | null
  fee_min_usd: number | null
  rate_from: boolean
  tenor_rules: { from: number; months: number[] }[]
  notes: string[]
  source_url: string | null
  vehicle_types: VehicleType[]
  is_active: boolean
  updated_at: string
}
export type EvModel = {
  id: string
  maker_id: string
  maker_name: string
  model_name: string
  vehicle_type: VehicleType
  price_usd: number
  battery_warranty_months: number | null
  rent_per_day_usd: number | null
  rtb_per_day_usd: number | null
  rtb_months: number | null
  trial_days: number
  deposit_usd: number
  range_km: number | null
  battery_kwh: number | null
  stock: number
  is_active: boolean
  updated_at: string
}
export type ApiMe = {
  partner: { id: string; type: 'bank' | 'ev_maker'; legal_name: string; status: string; live_enabled_at: string | null }
  this_key: { prefix: string; is_test: boolean }
  keys: { id: string; key_prefix: string; is_test: boolean; created_at: string; last_used_at: string | null; revoked_at: string | null }[]
  webhooks: Webhook[]
}
export type Webhook = { id: string; url: string; is_test: boolean; created_at: string; secret?: string }
export type ApiEvent = { id: number; type: string; application_id: string; is_test: boolean; created_at: string }
export type Delivery = {
  id: number
  event_id: number
  type: string
  application_id: string
  status: 'pending' | 'succeeded' | 'failed'
  attempts: number
  next_attempt_at: string | null
  last_status_code: number | null
  last_error: string | null
  created_at: string
  delivered_at: string | null
}
export type List<T> = { data: T[]; has_more?: boolean }

export type Link = {
  connected: boolean
  error?: string
  partners?: Record<string, { approved: boolean; live: boolean }>
  applications?: ApiApplication[]
  keys?: { sandbox: string; production?: string }
}
export type Session = { role: 'partner' | 'grab' | 'driver'; name: string; login: string; partnerId: string }

/** What the server refused, with its code and HTTP status (see "Errors" in the API docs). */
export class ApiCallError extends Error {
  code?: string
  status?: number
  constructor(message: string, code?: string, status?: number) {
    super(message)
    this.code = code
    this.status = status
  }
}
/** The account this page was opened with. The server refuses a call when another tab signed in as someone else. */
let account = ''
export const setAccount = (login?: string) => void (account = login ?? '')
export const headers = (body?: unknown): Record<string, string> => ({ ...(body ? { 'Content-Type': 'application/json' } : {}), ...(account ? { 'X-Account': encodeURIComponent(account) } : {}) })
export const OTHER_ACCOUNT = 'other_account'

/** One call to our server. Throws with a sentence to show when it was refused. */
export const server = <T>(path: string, body?: object) => ask<T>(path, { headers: headers(body), ...(body && { method: 'POST', body: JSON.stringify(body) }) })
/** Sends one image or PDF of the partner's own offer. */
export const sendFile = <T>(offerId: string, name: string, file: Blob) =>
  ask<T>('/offer/files?offer=' + offerId, { method: 'POST', headers: { ...headers(), 'X-File-Name': encodeURIComponent(name) }, body: file })

async function ask<T>(path: string, init: RequestInit): Promise<T> {
  let r: Response
  try {
    r = await fetch('/api' + path, init)
  } catch {
    throw new ApiCallError('The server is not answering. Check your connection.')
  }
  const answer = await r.json().catch(() => null)
  if (!r.ok || !answer) throw new ApiCallError(answer?.error || 'The server is not answering.', answer?.code, r.status)
  return answer as T
}

export type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'
/** One call to the partner API as this partner. After a change, `link` is the portal's new state. */
export async function callApi<T>(as: string, method: Method, path: string, body?: object): Promise<{ result: T; link?: Link }> {
  const { result, ...link } = await server<Link & { result: T }>('/partner/call', { as, method, path, body })
  return { result, link: method === 'GET' ? undefined : link }
}

const STAGE: Partial<Record<ApiStatus, Stage>> = {
  sent_to_bank: 'bank_review',
  bank_review: 'bank_review',
  sent_to_maker: 'maker_review',
  approved: 'ordered',
  ordered: 'ordered',
  preparing: 'prep',
  ready: 'ready',
  handed_over: 'active',
  rejected: 'declined',
  cancelled: 'declined',
}

/** The practice drivers of POST /v1/sandbox/reset. Only the partner who asked for them sees them. */
const isSandbox = (a: ApiApplication) => a.portal.driverId.startsWith('SANDBOX-')

function history(a: ApiApplication, db: DB): Note[] {
  const bank = partnerName(db, a.portal.bankId)
  const maker = partnerName(db, a.portal.makerId)
  const first = a.plan === 'loan' ? bank : maker
  const out: Note[] = [{ at: a.sent_at ?? a.created_at, by: 'Driver app', text: `Sent the request to ${first}` }]
  if (a.decided_at) {
    const said = a.status === 'rejected' ? 'Rejected' + (a.decision_note ? ': ' + a.decision_note : '') : a.loan ? `Approved at ${a.loan.offered_rate_pct}% a year` : 'Said yes'
    out.push({ at: a.decided_at, by: first, text: said })
  }
  const seen = new Set<string>()
  for (const s of a.portal.steps) {
    const text = { bank_review: 'Started checking', preparing: 'Getting the EV ready', ready: 'EV is ready', handed_over: 'Given to driver', cancelled: 'Cancelled the request' }[s.status as string]
    if (!text || seen.has(s.status)) continue
    seen.add(s.status)
    out.push({ at: s.at, by: s.status === 'bank_review' ? bank : s.status === 'cancelled' && (a.driver_cancelled || !a.decided_at) ? 'Driver app' : maker, text })
  }
  return out.sort((x, y) => x.at.localeCompare(y.at))
}

function toDriver(a: ApiApplication, db: DB): Driver | null {
  const stage = STAGE[a.status]
  if (!stage) return null
  return {
    id: a.id,
    driverId: a.portal.driverId,
    api: a,
    status: a.status,
    stage,
    plan: a.plan,
    name: a.driver.full_name,
    phone: a.driver.phone,
    area: a.driver.province ?? '',
    bankId: a.portal.bankId,
    makerId: a.portal.makerId,
    updatedAt: a.updated_at,
    events: history(a, db),
  }
}

/** The portal's data with every application from the API. */
export function withLink(db: DB, link: Link | null, me: string | null): DB {
  if (!link?.applications) return { ...db, drivers: [] }
  // Practice drivers belong to one partner's sandbox, not to Grab's own pages
  const viewer = db.partners.find((p) => p.id === me)
  const partner = !!viewer && isApiType(viewer.type)
  const drivers = link.applications.filter((a) => partner || !isSandbox(a)).flatMap((a) => toDriver(a, db) ?? [])
  const keys = link.keys
  if (!keys) return { ...db, drivers }
  return {
    ...db,
    drivers,
    partners: db.partners.map((p) =>
      p.id !== me
        ? p
        : { ...p, keys: [{ env: 'sandbox' as const, key: keys.sandbox }, ...(keys.production ? [{ env: 'production' as const, key: keys.production }] : [])] },
    ),
  }
}
