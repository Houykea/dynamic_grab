/**
 * The go-live checks, made for real: each one is the documented call, with the partner's own test key.
 * A check that needs an application to work on first asks for fresh practice ones (POST /v1/sandbox/reset).
 */
import type { ApiApplication, ApiMe, EvModel, List, LoanProduct, Method, Webhook } from './api'
import { ApiCallError } from './api'

export type ApiCaller = <T>(method: Method, path: string, body?: object) => Promise<T>
type Ctx = {
  call: ApiCaller
  hookUrl: string
  /** A loan no bank has approved yet, to show that a maker can't read it. */
  hiddenLoanId?: string
  onSecret: (secret: string) => void
}

const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)

/** One application with this status and plan. Resets the sandbox when there is none. */
async function practice(call: ApiCaller, query: string) {
  const find = async () => (await call<List<ApiApplication>>('GET', '/v1/applications?limit=1&' + query)).data[0]
  const found = await find()
  if (found) return found
  await call('POST', '/v1/sandbox/reset')
  const fresh = await find()
  if (!fresh) throw new ApiCallError('The sandbox has no application for this check.')
  return fresh
}

async function approveOne(call: ApiCaller) {
  const a = await practice(call, 'status=sent_to_bank')
  const products = await call<List<LoanProduct>>('GET', '/v1/loan-products')
  const rate = products.data.find((p) => p.id === a.loan!.product_id)!.rate_min_pct
  await call('POST', `/v1/applications/${a.id}/decision`, { decision: 'approved', offered_rate_pct: rate, payout_date: inDays(3) })
}

const RUN: Record<string, (c: Ctx, bank: boolean) => Promise<unknown>> = {
  me: ({ call }) => call('GET', '/v1/me'),
  offer: async ({ call }, bank) => {
    const { partner } = await call<ApiMe>('GET', '/v1/me')
    if (bank) {
      const { data } = await call<List<LoanProduct>>('GET', '/v1/loan-products')
      if (data.some((p) => p.bank_id === partner.id && p.is_active)) return
      return call('POST', '/v1/loan-products', { name: 'EV Tuk-tuk Loan', rate_min_pct: 5, rate_max_pct: 10, term_months: [24, 36, 48], max_amount_usd: 40000, min_months_on_grab: 6 })
    }
    const { data } = await call<List<EvModel>>('GET', '/v1/ev-models')
    if (data.some((m) => m.maker_id === partner.id && m.is_active)) return
    return call('POST', '/v1/ev-models', { model_name: 'T1 electric tuk-tuk', vehicle_type: 'tuktuk', price_usd: 4800, rent_per_day_usd: 6, battery_warranty_months: 96, stock: 40 })
  },
  webhook: async ({ call, hookUrl, onSecret }) => {
    if ((await call<List<Webhook>>('GET', '/v1/webhooks')).data.length) return
    const made = await call<Webhook>('POST', '/v1/webhooks', { url: hookUrl })
    if (made.secret) onSecret(made.secret)
  },
  approve: ({ call }) => approveOne(call),
  decline: async ({ call }) => {
    const a = await practice(call, 'status=sent_to_bank')
    await call('POST', `/v1/applications/${a.id}/decision`, { decision: 'rejected', note: 'Not enough months on Grab' })
  },
  disburse: async ({ call }) => {
    const { data } = await call<List<ApiApplication>>('GET', '/v1/applications?status=approved')
    if (!data.some((a) => a.loan?.payout_date)) await approveOne(call)
  },
  lead_status: async ({ call }) => {
    const a = await practice(call, 'status=approved')
    await call('POST', `/v1/applications/${a.id}/progress`, { step: 'ordered' })
    await call('POST', `/v1/applications/${a.id}/progress`, { step: 'preparing' })
  },
  handover: async ({ call }) => {
    const a = await practice(call, 'plan=rent&status=sent_to_maker')
    await call('POST', `/v1/applications/${a.id}/decision`, { decision: 'approved' })
    await call('POST', `/v1/applications/${a.id}/handover`, { handover_date: inDays(0), plate_number: '2AB-1234' })
  },
  loan_rule: async ({ call, hiddenLoanId }) => {
    if (!hiddenLoanId) throw new ApiCallError('No loan is waiting for a bank right now, so there is nothing to test this with.')
    try {
      await call('GET', '/v1/applications/' + hiddenLoanId)
    } catch (e) {
      if (e instanceof ApiCallError && e.status === 404) return
      throw e
    }
    throw new ApiCallError('The API showed a loan that no bank has approved.')
  },
}

export const runCheck = (id: string, ctx: Ctx, bank: boolean) => RUN[id](ctx, bank)
