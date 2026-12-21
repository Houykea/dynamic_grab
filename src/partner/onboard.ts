/**
 * Partner onboarding through the API.
 * Grab registers a bank or EV maker and invites it. The partner signs in to the developer portal,
 * gets a sandbox key, passes the go-live checks with test calls, and asks for go-live. Grab then issues a production key.
 * The API itself is in partner-api/ (start it with `npm run api`).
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

/** One address for test and live: the key decides which data a call sees. Set VITE_PARTNER_API_URL when building for a server. */
export const API_URL: string = import.meta.env.VITE_PARTNER_API_URL ?? 'http://localhost:3000'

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
    { id: 'offer', label: 'Loan product added', call: 'POST /v1/loan-products' },
    { id: 'webhook', label: 'Webhook added', call: 'POST /v1/webhooks' },
    { id: 'approve', label: 'One test application approved', call: 'POST /v1/applications/{id}/decision' },
    { id: 'decline', label: 'One declined, with a reason', call: 'POST /v1/applications/{id}/decision' },
    { id: 'disburse', label: 'Payout date sent with the approval', call: 'POST /v1/applications/{id}/decision' },
  ],
  oem: [
    { id: 'me', label: 'Key works', call: 'GET /v1/me' },
    { id: 'offer', label: 'EV models added with prices', call: 'POST /v1/ev-models' },
    { id: 'webhook', label: 'Webhook added', call: 'POST /v1/webhooks' },
    { id: 'lead_status', label: 'One test order moved to preparing', call: 'POST /v1/applications/{id}/progress' },
    { id: 'handover', label: 'One rental handover recorded', call: 'POST /v1/applications/{id}/handover' },
    { id: 'loan_rule', label: 'A loan the bank has not approved stays hidden (404)', call: 'GET /v1/applications/{id}' },
  ],
}
export const checksOf = (p: Partner) => (isApiType(p.type) ? CHECKS[p.type] : [])
export const passedCount = (p: Partner) => checksOf(p).filter((c) => p.checks?.[c.id]).length
export const allPassed = (p: Partner) => checksOf(p).length > 0 && passedCount(p) === checksOf(p).length

export function newKey(env: ApiKey['env']) {
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')
  return (env === 'sandbox' ? 'evp_test_' : 'evp_live_') + hex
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

/** What the partners table says about API access. */
export function apiAccess(p: Partner) {
  if (!isApiType(p.type)) return '–'
  const s = statusOf(p)
  if (s === 'invited') return 'Has not signed in'
  if (s === 'sandbox') return `Testing, ${passedCount(p)} of ${checksOf(p).length} checks`
  if (s === 'golive_requested') return 'Waiting for your review'
  return keyOf(p, 'production') || !p.status ? 'Production key' : '–'
}
