/**
 * What each API call sends back, with made-up values. One driver and one offer run through all of them.
 * They follow what the server sends (backend/api/src/modules), including what one side may not see.
 */
import type { ApiPartnerType } from '../onboard'

const BANK = '7d1f0a52-3c6e-4b8a-9f21-5e0c4a7b1d10'
const MAKER = '2b9c4e71-8a05-4f3d-b6e2-91d7f0c35a20'
const LOAN = 'c40e8d13-6f2b-4a97-8d5c-0b3e72a9f430'
const EV = 'e85a1b06-94d7-4c2e-a1f8-6c7d30b2e540'
const APP = 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d'
const APP2 = 'b2c3d4e5-6f7a-4b8c-9d0e-1f2a3b4c5d6e'
const APP3 = 'c3d4e5f6-7a8b-4c9d-8e1f-2a3b4c5d6e7f'
const HOOK = 'f6071829-3a4b-4c5d-9e6f-708192a3b4c5'
const KEY = { prefix: 'evp_test_3f9a1c07', is_test: true }
const at = (day: number, time = '09:30') => `2027-01-${String(day).padStart(2, '0')}T${time}:00.000Z`

/** Values for the bodies you send, where the API file gives no example. */
export const SEND: Record<string, unknown> = {
  term_months: [24, 36],
  documents_needed: ['id_card'],
  vehicle_types: ['tuktuk'],
  vehicle_type: 'tuktuk',
  is_active: true,
  decision: 'approved',
  offered_rate_pct: 8,
  payout_date: '2027-01-15',
  note: 'Welcome',
  step: 'ordered',
  handover_date: '2027-01-20',
  plate_number: 'PP 1A-2345',
  url: 'https://example.com/grab-webhook',
}

const loanProduct = {
  id: LOAN,
  bank_id: BANK,
  bank_name: 'Sample Bank',
  name: 'EV Tuk-tuk Loan',
  rate_min_pct: 5,
  rate_max_pct: 10,
  term_months: [24, 36],
  max_amount_usd: 5000,
  min_months_on_grab: 6,
  min_monthly_earnings_usd: 200,
  documents_needed: ['id_card'],
  down_payment_pct: 10,
  max_share_pct: 35,
  min_rating: 4.5,
  answer_days: 2,
  vehicle_types: ['tuktuk'],
  is_active: true,
  updated_at: at(4),
}
const evModel = {
  id: EV,
  maker_id: MAKER,
  maker_name: 'Sample EV Maker',
  model_name: 'E-Tuk 3',
  vehicle_type: 'tuktuk',
  price_usd: 4800,
  battery_warranty_months: 36,
  rent_per_day_usd: 5,
  rtb_per_day_usd: 6.2,
  rtb_months: 30,
  trial_days: 7,
  deposit_usd: 0,
  range_km: 120,
  battery_kwh: 7.2,
  stock: 12,
  is_active: true,
  updated_at: at(4),
}

/** Adding or editing answers with the saved offer alone: no company name, but when it was made. */
const saved = <T extends object>(offer: T, company: keyof T) => ({ ...offer, [company]: undefined, created_at: at(4) })

type Change = { status: string; decided?: boolean; handover?: boolean; updated: string }
/** One application. A loan has no `rent`, a rental has no `loan`; an EV maker does not see a loan driver's earnings. */
function application(type: ApiPartnerType, plan: 'loan' | 'rent', c: Change) {
  return {
    id: APP,
    plan,
    status: c.status,
    is_test: true,
    driver: { full_name: 'Sandbox Dara', phone: '+8550000001', vehicle_type: 'tuktuk', province: 'Phnom Penh' },
    income_report: {
      months_on_grab: 26,
      trips_per_month: 340,
      rating: 4.9,
      practice: true,
      ...(type === 'bank' || plan === 'rent' ? { avg_monthly_earnings_usd: 430 } : {}),
    },
    loan:
      plan === 'loan'
        ? {
            product_id: LOAN,
            product_name: loanProduct.name,
            bank_id: BANK,
            bank_name: loanProduct.bank_name,
            amount_usd: 4320,
            term_months: 36,
            daily_payment_usd: c.decided ? 4.51 : 4.32,
            offered_rate_pct: c.decided ? 8 : null,
            payout_date: c.decided ? '2027-01-15' : null,
            decision_note: null,
          }
        : null,
    rent: plan === 'rent' ? { per_day_usd: 5, days: 30, months_to_own: null } : null,
    ev_model: { id: EV, model_name: evModel.model_name, vehicle_type: 'tuktuk', price_usd: 4800, maker_id: MAKER, maker_name: evModel.maker_name },
    decision_note: null,
    handover: c.handover ? { handover_date: '2027-01-20', plate_number: 'PP 1A-2345' } : null,
    created_at: at(10),
    sent_at: at(10, '09:32'),
    decided_at: c.decided ? at(11, '14:05') : null,
    updated_at: c.updated,
  }
}

export const sampleEvent = (type: ApiPartnerType) => ({
  id: 41,
  type: type === 'bank' ? 'application.sent_to_bank' : 'application.approved',
  application_id: APP,
  is_test: true,
  created_at: type === 'bank' ? at(10, '09:32') : at(11, '14:05'),
})

/** The answer to one call, for a bank or an EV maker. Undefined for a call that has no sample yet. */
export function sampleAnswer(method: string, path: string, type: ApiPartnerType): unknown {
  const bank = type === 'bank'
  // What this partner finds waiting for it
  const waiting = application(type, 'loan', bank ? { status: 'sent_to_bank', updated: at(10, '09:32') } : { status: 'approved', decided: true, updated: at(11, '14:05') })
  const webhook = { id: HOOK, url: SEND.url, is_test: true, created_at: at(5) }
  switch (`${method} ${path}`) {
    case 'get /v1/me':
      return {
        partner: { id: bank ? BANK : MAKER, type: bank ? 'bank' : 'ev_maker', legal_name: bank ? loanProduct.bank_name : evModel.maker_name, status: 'approved', live_enabled_at: null },
        this_key: KEY,
        keys: [{ id: 'd5e6f708-192a-4b3c-8d4e-5f60718293a4', key_prefix: KEY.prefix, is_test: true, created_at: at(4), last_used_at: at(10), revoked_at: null }],
        webhooks: [webhook],
      }
    case 'get /v1/loan-products':
      return { data: [loanProduct] }
    case 'post /v1/loan-products':
    case 'patch /v1/loan-products/{id}':
      return saved(loanProduct, 'bank_name')
    case 'get /v1/ev-models':
      return { data: [evModel] }
    case 'post /v1/ev-models':
    case 'patch /v1/ev-models/{id}':
      return saved(evModel, 'maker_name')
    case 'get /v1/applications':
      return { data: [waiting], has_more: false }
    case 'get /v1/applications/{id}':
      return waiting
    case 'get /v1/applications/{id}/income-report':
      return {
        id: '9c0d1e2f-3a4b-4c5d-8e6f-7a8b9c0d1e2f',
        months_on_grab: 26,
        trips_per_month: 340,
        avg_monthly_earnings_usd: 430,
        monthly_earnings: [410, 425, 418, 440, 436, 451].map((earnings_usd, i) => ({ month: `2026-${String(i + 7).padStart(2, '0')}`, earnings_usd })),
        rating: 4.9,
        source: 'mock',
        period_end: '2026-12-31',
        created_at: at(10),
        practice: true,
        consent: { text: `Grab can show ${bank ? loanProduct.bank_name : evModel.maker_name} how much I earn.`, given_at: at(10, '09:31'), given_via: 'driver_app' },
      }
    case 'post /v1/applications/{id}/review':
      return application(type, 'loan', { status: 'bank_review', updated: at(10, '11:00') })
    case 'post /v1/applications/{id}/decision':
      return bank ? application(type, 'loan', { status: 'approved', decided: true, updated: at(11, '14:05') }) : { ...application(type, 'rent', { status: 'ordered', updated: at(11, '14:05') }), decision_note: SEND.note, decided_at: at(11, '14:05') }
    case 'post /v1/applications/{id}/progress':
      return application(type, 'loan', { status: 'ordered', decided: true, updated: at(12) })
    case 'post /v1/applications/{id}/handover':
      return application(type, 'loan', { status: 'handed_over', decided: true, handover: true, updated: at(20) })
    case 'get /v1/events':
      return { data: [sampleEvent(type)], next_after: 41 }
    case 'get /v1/webhooks':
      return { data: [webhook] }
    case 'post /v1/webhooks':
      return { ...webhook, secret: 'whsec_9b1c...', note: 'Save the secret now. It is shown only once. Use it to check X-EVP-Signature.' }
    case 'delete /v1/webhooks/{id}':
      return { id: HOOK, deleted: true }
    case 'get /v1/webhook-deliveries': {
      const e = sampleEvent(type)
      return { data: [{ id: 12, event_id: e.id, type: e.type, application_id: APP, status: 'delivered', attempts: 1, next_attempt_at: null, last_status_code: 200, last_error: null, created_at: e.created_at, delivered_at: e.created_at.replace(':00.000Z', ':01.000Z') }] }
    }
    case 'post /v1/sandbox/reset':
      return bank
        ? { removed: 0, created: 3, application_ids: [APP, APP2, APP3], next_step: 'GET /v1/events, then GET /v1/applications/{id} and POST /v1/applications/{id}/decision' }
        : {
            removed: 0,
            created: 5,
            application_ids: [APP, APP2, APP3, 'd4e5f6a7-8b9c-4d0e-9f2a-3b4c5d6e7f80', 'e5f6a7b8-9c0d-4e1f-8a3b-4c5d6e7f8091'],
            next_step: 'GET /v1/events, then POST /v1/applications/{id}/decision for rentals, /progress and /handover for every EV',
          }
  }
}
