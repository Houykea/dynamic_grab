/**
 * The partner API and its Postgres, seen from the portal (partner-link.js on the dev server does the calls).
 * While they run, applications come from there and every decision is saved there.
 * Without them the portal works on its sample data.
 */
import type { DB, Driver, Ev, Partner, Stage } from './data'
import { addApiModel, daily, modelOf, partnerName, suggestRate } from './data'
import { isApiType, statusOf } from './onboard'

export type ApiStatus = 'draft' | 'sent_to_bank' | 'sent_to_maker' | 'bank_review' | 'approved' | 'rejected' | 'ordered' | 'preparing' | 'ready' | 'handed_over' | 'cancelled'

/** The statuses of GET /v1/applications?status=, in the order they happen. */
export const API_STATUSES: Exclude<ApiStatus, 'draft'>[] = ['sent_to_bank', 'bank_review', 'sent_to_maker', 'approved', 'ordered', 'preparing', 'ready', 'handed_over', 'rejected', 'cancelled']
export const API_STATUS_LABEL: Record<ApiStatus, string> = {
  draft: 'Waiting for Grab',
  sent_to_bank: 'Sent to bank',
  bank_review: 'Bank review',
  sent_to_maker: 'Sent to EV maker',
  approved: 'Approved',
  ordered: 'Ordered',
  preparing: 'Preparing',
  ready: 'Ready',
  handed_over: 'Handed over',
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
  plan: 'loan' | 'rent'
  status: ApiStatus
  is_test: boolean
  driver: { full_name: string; phone: string; vehicle_type: VehicleType; province: string | null }
  income_report: { months_on_grab: number; trips_per_month: number; rating: number | null; avg_monthly_earnings_usd?: number | null }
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
    decision_note: string | null
  } | null
  rent: { per_day_usd: number | null; days: number | null } | null
  ev_model: { id: string; model_name: string; vehicle_type: VehicleType; price_usd: number; maker_id: string; maker_name: string }
  decision_note: string | null
  handover: { handover_date: string; plate_number: string | null } | null
  created_at: string
  sent_at: string | null
  decided_at: string | null
  updated_at: string
  portal: { driverId: string; byGrab: boolean; bankId?: string; makerId: string; modelId?: string; steps: { status: ApiStatus; at: string }[] }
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

export type ApiAction =
  | { action: 'send'; driver: Driver; bankId?: string; amount?: number; term?: number; daily?: number }
  | { action: 'partner'; id: string; name: string; type: string; contact: string; email: string; phone?: string; approved: boolean; live: boolean }
  | { action: 'rotate'; as: string }
  | { action: 'reset' }

const URL_ = '/api/partner'
const off = (error: string): Link => ({ connected: false, error })

export async function readLink(as?: string | null): Promise<Link> {
  try {
    const r = await fetch(URL_ + (as ? '?as=' + encodeURIComponent(as) : ''))
    // A built site without the dev server answers with its index page
    if (!r.headers.get('content-type')?.includes('json')) return off('')
    return (await r.json()) as Link
  } catch {
    return off('')
  }
}
/** What the API refused, with its own code and HTTP status (see "Errors" in the API docs). */
export class ApiCallError extends Error {
  code?: string
  status?: number
  constructor(message: string, code?: string, status?: number) {
    super(message)
    this.code = code
    this.status = status
  }
}
async function post<T>(msg: object): Promise<T> {
  let r: Response
  try {
    r = await fetch(URL_, { method: 'POST', body: JSON.stringify(msg) })
  } catch {
    throw new ApiCallError('The partner API is not answering.')
  }
  const answer = await r.json().catch(() => null)
  if (!r.ok || !answer) throw new ApiCallError(answer?.error || 'The partner API refused this.', answer?.code, answer?.status)
  return answer as T
}
/** Does one thing and returns the new state. Throws with a sentence to show when it was refused. */
export const sendLink = (msg: ApiAction) => post<Link>(msg)

export type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'
/** One call to the partner API as this partner. After a change, `link` is the portal's new state. */
export async function callApi<T>(as: string, method: Method, path: string, body?: object): Promise<{ result: T; link?: Link }> {
  const { result, ...link } = await post<Link & { result: T }>({ action: 'call', as, method, path, body })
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
export const isSandbox = (d: Pick<Driver, 'id'>) => d.id.startsWith('SANDBOX-')

/** The API status of any driver, also of one that is only in the portal's own data. */
export function apiStatusOf(d: Driver): ApiStatus {
  if (d.status && STAGE[d.status] === d.stage) return d.status
  const s: Record<Stage, ApiStatus> = {
    lead: 'draft', bank_review: 'sent_to_bank', maker_review: 'sent_to_maker', declined: 'rejected', ordered: 'ordered', prep: 'preparing', ready: 'ready', active: 'handed_over', linked: 'handed_over',
  }
  return s[d.stage]
}

/** A driver as an application of the API. One that is not in the API gets the same shape from the portal's data. */
export function asApplication(d: Driver, db: DB): ApiApplication {
  if (d.api) return d.api
  const m = modelOf(d.modelId)
  const vehicle: VehicleType = m.kind === 'tuk-tuk' ? 'tuktuk' : m.kind
  const at = d.events[0]?.at ?? d.updatedAt
  const rent = d.plan === 'rent'
  return {
    id: d.id,
    plan: rent ? 'rent' : 'loan',
    status: apiStatusOf(d),
    is_test: true,
    driver: { full_name: d.name, phone: d.phone, vehicle_type: vehicle, province: d.area + ', Phnom Penh' },
    income_report: { months_on_grab: Math.round(d.tenure * 12), trips_per_month: d.trips30, rating: d.rating, avg_monthly_earnings_usd: Math.round(d.avgDaily * 30) },
    loan:
      rent || !d.loan
        ? null
        : {
            product_id: '',
            product_name: partnerName(db, d.bankId) + ' EV loan',
            bank_id: d.bankId ?? '',
            bank_name: partnerName(db, d.bankId),
            amount_usd: d.loan.amount,
            term_months: d.loan.term,
            daily_payment_usd: Math.round(daily(d.loan.amount, d.loan.rate ?? suggestRate(d), d.loan.term) * 100) / 100,
            offered_rate_pct: d.loan.rate ?? null,
            payout_date: d.loan.payoutDate ?? null,
            decision_note: d.loan.reason ?? null,
          },
    rent: rent ? { per_day_usd: null, days: null } : null,
    ev_model: { id: m.id, model_name: m.name, vehicle_type: vehicle, price_usd: m.price, maker_id: m.maker, maker_name: partnerName(db, m.maker) },
    decision_note: d.loan?.reason ?? null,
    handover: d.handover ? { handover_date: d.handover.date, plate_number: d.handover.plate ?? null } : null,
    created_at: at,
    sent_at: d.stage === 'lead' ? null : at,
    decided_at: d.loan?.decidedAt ?? null,
    updated_at: d.updatedAt,
    portal: { driverId: d.id, byGrab: true, bankId: d.bankId, makerId: m.maker, modelId: m.id, steps: [] },
  }
}

function history(a: ApiApplication, db: DB): Ev[] {
  const bank = partnerName(db, a.portal.bankId)
  const maker = partnerName(db, a.portal.makerId)
  const first = a.plan === 'loan' ? bank : maker
  const out: Ev[] = [
    a.portal.byGrab
      ? { at: a.sent_at ?? a.created_at, by: 'Grab', text: `Pre-qualified, sent to ${first}` }
      : { at: a.sent_at ?? a.created_at, by: 'Driver app', text: `Sent the Grab income report to ${first}` },
  ]
  if (a.decided_at) {
    const said = a.status === 'rejected' ? 'Declined' + (a.decision_note ? ': ' + a.decision_note : '') : a.loan ? `Approved at ${a.loan.offered_rate_pct}% a year` : 'Accepted the rental'
    out.push({ at: a.decided_at, by: first, text: said })
  }
  const seen = new Set<string>()
  for (const s of a.portal.steps) {
    const text = { bank_review: 'Started the review', preparing: 'Vehicle in preparation', ready: 'Ready for pickup', handed_over: 'Handed over. EV driver app switched on' }[s.status as string]
    if (!text || seen.has(s.status)) continue
    seen.add(s.status)
    out.push({ at: s.at, by: s.status === 'bank_review' ? bank : maker, text })
  }
  if (a.handover && !seen.has('handed_over')) out.push({ at: a.updated_at, by: maker, text: 'Handed over. EV driver app switched on' })
  return out.sort((x, y) => x.at.localeCompare(y.at))
}

function toDriver(a: ApiApplication, db: DB): Driver | null {
  const stage = STAGE[a.status]
  if (!stage) return null
  const modelId = a.portal.modelId ?? a.ev_model.id
  if (!a.portal.modelId) {
    const v = a.ev_model.vehicle_type
    addApiModel({ id: modelId, maker: a.portal.makerId, kind: v === 'tuktuk' ? 'tuk-tuk' : v, name: a.ev_model.model_name, battery: 0, range: 0, price: a.ev_model.price_usd, stock: 0 })
  }
  return {
    // Every partner's sandbox has the same practice drivers, so those are told apart by application
    id: a.portal.driverId.startsWith('SANDBOX-') ? a.portal.driverId + '-' + a.id.slice(0, 4) : a.portal.driverId,
    apiId: a.id,
    api: a,
    status: a.status,
    handover: a.handover ? { date: a.handover.handover_date, plate: a.handover.plate_number ?? undefined } : undefined,
    name: a.driver.full_name,
    phone: a.driver.phone,
    area: (a.driver.province ?? 'Phnom Penh').replace(/, Phnom Penh$/, ''),
    tenure: Math.round((a.income_report.months_on_grab / 12) * 10) / 10,
    rating: a.income_report.rating ?? 0,
    trips30: a.income_report.trips_per_month,
    avgDaily: (a.income_report.avg_monthly_earnings_usd ?? 0) / 30,
    plan: a.plan,
    stage,
    bankId: a.portal.bankId,
    loan: a.loan
      ? { amount: a.loan.amount_usd, term: a.loan.term_months, rate: a.loan.offered_rate_pct ?? undefined, decidedAt: a.decided_at ?? undefined, payoutDate: a.loan.payout_date ?? undefined, reason: a.status === 'rejected' ? (a.decision_note ?? undefined) : undefined }
      : undefined,
    modelId,
    updatedAt: a.updated_at,
    events: history(a, db),
  }
}

/** The portal's data with every application from the API in place of its sample copy. */
export function withLink(db: DB, link: Link | null, me: string | null): DB {
  if (!link?.connected || !link.applications) return db
  const byDriver = new Map<string, Driver>()
  // A driver may have a second request after a "no": show the newest one
  for (const a of [...link.applications].sort((x, y) => x.created_at.localeCompare(y.created_at))) {
    const d = toDriver(a, db)
    if (d) byDriver.set(d.id, d)
  }
  // Practice drivers belong to one partner's sandbox, not to Grab's own pages
  const viewer = db.partners.find((p) => p.id === me)
  const drivers = [...byDriver.values()].filter((d) => !isSandbox(d) || (viewer && isApiType(viewer.type)))
  const added = new Map(drivers.filter((d) => !db.models.some((m) => m.id === d.modelId)).map((d) => [d.modelId, modelOf(d.modelId)]))
  const keys = link.keys
  return {
    ...db,
    drivers: [...db.drivers.filter((d) => !byDriver.has(d.id)), ...drivers],
    models: [...db.models, ...added.values()],
    partners: keys
      ? db.partners.map((p) =>
          p.id !== me || !isApiType(p.type)
            ? p
            : {
                ...p,
                keys: [
                  { env: 'sandbox' as const, key: keys.sandbox, createdAt: '' },
                  ...(keys.production ? [{ env: 'production' as const, key: keys.production, createdAt: '' }] : []),
                ],
              },
        )
      : db.partners,
  }
}

/** The first partner whose onboarding step in the portal is not in Postgres yet, as the action that saves it. */
export function partnerToSave(db: DB, link: Link | null): ApiAction | null {
  if (!link?.connected || !link.partners) return null
  const behind = (p: Partner) => {
    const saved = link.partners![p.id]
    const s = statusOf(p)
    return !saved || (s !== 'invited' && !saved.approved) || (s === 'live' && !saved.live)
  }
  const p = db.partners.find((x) => isApiType(x.type) && behind(x))
  if (!p) return null
  const s = statusOf(p)
  return { action: 'partner', id: p.id, name: p.name, type: p.type, contact: p.contact, email: p.email, phone: p.phone, approved: s !== 'invited', live: s === 'live' }
}
