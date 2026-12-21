/**
 * Partner onboarding through the API.
 * Grab registers a bank or manufacturer and sends an invite. The partner signs in to the developer portal,
 * gets a sandbox key, passes the go-live checks with test calls, and asks for go-live. Grab then issues a production key.
 * The API addresses are placeholders for the prototype.
 */
import type { Note, Partner, PartnerType } from './data'

export type PartnerStatus = 'invited' | 'sandbox' | 'golive_requested' | 'live'
export type ApiPartnerType = Extract<PartnerType, 'bank' | 'oem'>
export type ApiKey = { env: 'sandbox' | 'production'; key: string; createdAt: string }

export const STATUS_LABEL: Record<PartnerStatus, string> = {
  invited: 'Invited',
  sandbox: 'In sandbox',
  golive_requested: 'Go-live requested',
  live: 'Live',
}
export const STATUS_TONE: Record<PartnerStatus, 'grey' | 'blue' | 'amber' | 'green'> = {
  invited: 'grey',
  sandbox: 'blue',
  golive_requested: 'amber',
  live: 'green',
}
/** Partners who joined before API onboarding have no status: they are live. */
export const statusOf = (p: Partner): PartnerStatus => p.status ?? 'live'
export const isApiType = (t: PartnerType): t is ApiPartnerType => t === 'bank' || t === 'oem'

export const ONBOARD_TRACK: { id: PartnerStatus; label: string }[] = [
  { id: 'invited', label: 'Invited' },
  { id: 'sandbox', label: 'Sandbox' },
  { id: 'golive_requested', label: 'Go-live check' },
  { id: 'live', label: 'Live' },
]
export const trackIndex = (s: PartnerStatus) => ONBOARD_TRACK.findIndex((t) => t.id === s)

export const BASE_URL = {
  sandbox: 'https://sandbox.api.grab-ev.example/v1',
  production: 'https://api.grab-ev.example/v1',
}

/** Documents Grab collects when it registers a partner. */
export const REG_DOCS: Record<ApiPartnerType, string[]> = {
  bank: ['Business registration', 'Patent tax certificate', 'Director ID or passport', 'NBC licence', 'Signed contract'],
  oem: ['Business registration', 'Patent tax certificate', 'Director ID or passport', 'Vehicle type approval or distributor letter', 'Signed contract'],
}

/** Go-live checks. Each is ticked by a successful sandbox call. */
export type Check = { id: string; label: string; call: string }
export const CHECKS: Record<ApiPartnerType, Check[]> = {
  bank: [
    { id: 'me', label: 'Key works', call: 'GET /v1/me' },
    { id: 'offer', label: 'Offer sent with loan products', call: 'PUT /v1/offers' },
    { id: 'webhook', label: 'Webhook answered a test event', call: 'POST <your webhook URL>' },
    { id: 'approve', label: 'One test application approved', call: 'POST /v1/applications/{id}/decision' },
    { id: 'decline', label: 'One declined, with a reason', call: 'POST /v1/applications/{id}/decision' },
    { id: 'disburse', label: 'One loan paid to the seller', call: 'POST /v1/applications/{id}/disbursed' },
  ],
  oem: [
    { id: 'me', label: 'Key works', call: 'GET /v1/me' },
    { id: 'offer', label: 'Offer sent with models and prices', call: 'PUT /v1/offers' },
    { id: 'webhook', label: 'Webhook answered a test event', call: 'POST <your webhook URL>' },
    { id: 'lead_status', label: 'One test lead moved to reserved', call: 'POST /v1/leads/{id}/status' },
    { id: 'handover', label: 'One rental handover recorded', call: 'POST /v1/leads/{id}/handover' },
    { id: 'loan_rule', label: 'Early handover for a loan buyer refused (409)', call: 'POST /v1/leads/{id}/handover' },
  ],
}
export const checksOf = (p: Partner) => (isApiType(p.type) ? CHECKS[p.type] : [])
export const passedCount = (p: Partner) => checksOf(p).filter((c) => p.checks?.[c.id]).length
export const allPassed = (p: Partner) => checksOf(p).length > 0 && passedCount(p) === checksOf(p).length

export function newKey(env: ApiKey['env']) {
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')
  return (env === 'sandbox' ? 'gk_test_' : 'gk_live_') + hex
}
export const maskKey = (k: string) => k.slice(0, 12) + '••••••••' + k.slice(-4)
export const keyOf = (p: Partner, env: ApiKey['env']) => p.keys?.find((k) => k.env === env)

export function newInvite(now = new Date()) {
  const token = Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 14)
  return { token, sentAt: now.toISOString(), expires: new Date(now.getTime() + 7 * 864e5).toISOString() }
}
export const inviteLink = (token: string) => location.origin + '/partner/invite/' + token

export const logTo = (p: Partner, by: string, text: string) => {
  const n: Note = { at: new Date().toISOString(), by, text }
  p.log = [...(p.log ?? []), n]
}

/* ---------------- API reference shown in the developer portal ---------------- */
export type Endpoint = { method: 'GET' | 'POST' | 'PUT'; path: string; text: string }
export const ENDPOINTS: Record<ApiPartnerType, Endpoint[]> = {
  bank: [
    { method: 'GET', path: '/v1/me', text: 'Your partner profile; checks the key works' },
    { method: 'PUT', path: '/v1/offers', text: 'Send your loan products (replaces the last offer)' },
    { method: 'GET', path: '/v1/applications?status=new', text: 'List applications from Grab drivers' },
    { method: 'GET', path: '/v1/applications/{id}', text: 'One application with the credit profile' },
    { method: 'POST', path: '/v1/applications/{id}/decision', text: 'Approve or decline' },
    { method: 'POST', path: '/v1/applications/{id}/disbursed', text: 'Loan paid to the seller' },
  ],
  oem: [
    { method: 'GET', path: '/v1/me', text: 'Your partner profile; checks the key works' },
    { method: 'PUT', path: '/v1/offers', text: 'Send models, prices and rent plans' },
    { method: 'GET', path: '/v1/leads?plan=rent', text: 'List leads (rent, buy_cash, buy_loan)' },
    { method: 'GET', path: '/v1/leads/{id}', text: 'One lead with the loan status' },
    { method: 'POST', path: '/v1/leads/{id}/status', text: 'Contacted, trial started, reserved, cancelled' },
    { method: 'POST', path: '/v1/leads/{id}/handover', text: 'Record the handover; the driver app switches to EV mode' },
  ],
}

export const WEBHOOKS: Record<ApiPartnerType, { event: string; when: string }[]> = {
  bank: [
    { event: 'application.created', when: 'A driver applies to your bank' },
    { event: 'application.withdrawn', when: 'The driver cancels' },
    { event: 'offer.published', when: 'Grab approved your offer' },
    { event: 'offer.returned', when: 'Grab sent your offer back with a note' },
  ],
  oem: [
    { event: 'lead.created', when: 'A driver wants to rent or buy from you' },
    { event: 'loan.disbursed', when: 'The bank paid the loan for one of your leads' },
    { event: 'offer.published', when: 'Grab approved your offer' },
    { event: 'offer.returned', when: 'Grab sent your offer back with a note' },
  ],
}

export const EXAMPLES: Record<ApiPartnerType, { title: string; code: string }[]> = {
  bank: [
    {
      title: 'Send your offer',
      code: `PUT /v1/offers
Authorization: Bearer gk_test_…
Idempotency-Key: 5b1e…

{
  "loan_products": [
    {
      "product_id": "ev-tuktuk-48",
      "loan_type": "vehicle_loan",
      "ev_types": ["tuktuk"],
      "currency": "USD",
      "rate_pct": 10.0,
      "rate_basis": "annual_reducing",
      "max_term_months": 48,
      "max_financing_pct": 85,
      "min_down_payment_pct": 15,
      "repayment_frequency": "monthly",
      "collateral": "vehicle",
      "fees": [{ "name": "Processing fee", "pct": 1.0 }]
    }
  ],
  "eligibility": { "min_months_with_grab": 6, "min_trips_6m": 300, "min_rating": 4.5 }
}`,
    },
    {
      title: 'An application',
      code: `GET /v1/applications/app_7Q2K

{
  "id": "app_7Q2K",
  "status": "new",
  "product_id": "ev-tuktuk-48",
  "driver": {
    "name": "Sophea Chan",
    "months_with_grab": 26,
    "trips_6m": 1840,
    "rating": 4.9,
    "avg_daily_earnings": 21.40,
    "income_report": { "id": "ir_88Z1", "verified": true }
  },
  "ev": { "seller_id": "p-oinion", "model_id": "m-tuk", "price": 4800.00 },
  "request": { "amount": 4080.00, "term_months": 36, "down_payment": 720.00 },
  "consent_id": "cns_3F0A"
}`,
    },
    {
      title: 'Approve it',
      code: `POST /v1/applications/app_7Q2K/decision

{ "decision": "approved", "amount": 4080.00, "rate_pct": 10.0, "term_months": 36 }`,
    },
  ],
  oem: [
    {
      title: 'Send your offer',
      code: `PUT /v1/offers
Authorization: Bearer gk_test_…
Idempotency-Key: 9c3d…

{
  "models": [
    {
      "model_id": "m-tuk",
      "name": "T1 electric tuk-tuk",
      "ev_type": "tuktuk",
      "price": 4800.00,
      "rent_per_day": 5.00,
      "offered_as": ["rent", "buy"],
      "in_stock": 40,
      "battery_warranty": "2 years"
    }
  ],
  "trial_week": true,
  "trade_in_terms": "Up to $300 for a working LPG tuk-tuk"
}`,
    },
    {
      title: 'A lead',
      code: `GET /v1/leads/lead_4M8P

{
  "id": "lead_4M8P",
  "plan": "buy_loan",
  "status": "reserved",
  "model_id": "m-tuk",
  "driver": {
    "name": "Sophea Chan",
    "months_with_grab": 26,
    "rating": 4.9,
    "area": "Sen Sok"
  },
  "loan": { "bank_id": "p-aba", "status": "disbursed", "amount": 4080.00 }
}`,
    },
    {
      title: 'Record the handover',
      code: `POST /v1/leads/lead_4M8P/handover

{ "type": "sale", "plate": "2AB-1234", "handed_over_at": "2026-12-24T10:00:00Z" }

// For buy_loan leads, before the bank pays:
// 409 { "error": { "code": "loan_not_disbursed" } }`,
    },
  ],
}

/** What the partners table says about API access. */
export function apiAccess(p: Partner) {
  if (!isApiType(p.type)) return '–'
  const s = statusOf(p)
  if (s === 'invited') return 'Has not signed in'
  if (s === 'sandbox') return `Testing, ${passedCount(p)} of ${checksOf(p).length} checks`
  if (s === 'golive_requested') return 'Waiting for your review'
  return keyOf(p, 'production') || !p.status ? 'Production key' : '–'
}

