// The loans, rentals and EVs that banks and EV makers offer, turned into
// "what you pay, what you need" for one driver and one EV.
import type { GrabRecord } from '@/lib/api'

export type Kind = 'tuk-tuk' | 'moto' | 'car'
export const KIND_LABEL: Record<Kind, string> = { 'tuk-tuk': 'Tuk-tuk', moto: 'Moto', car: 'Car' }

export type LoanDoc = 'id' | 'family' | 'licence' | 'earnings' | 'statement' | 'quote' | 'insurance' | 'guarantor' | 'collateral'
const DOCS: Record<LoanDoc, [label: string, who: 'you' | 'grab' | 'maker']> = {
  id: ['National ID card or passport', 'you'],
  family: ['Family book or residence book', 'you'],
  licence: ['Driving licence', 'you'],
  earnings: ['Grab earnings record', 'grab'],
  statement: ['Bank statement, last 6 months', 'you'],
  quote: ['Vehicle quote or purchase contract', 'maker'],
  insurance: ['Vehicle insurance', 'you'],
  guarantor: ['Guarantor ID card and signed letter', 'you'],
  collateral: ['Collateral title (land or house)', 'you'],
}

/** The documents a bank asks for. One the app has no words for is shown as the bank wrote it. */
export const docOf = (d: string) => DOCS[d as LoanDoc] ?? ([d.charAt(0).toUpperCase() + d.slice(1), 'you'] as const)

/** A bank's loan, as the bank set it in the partner portal. */
export type Product = {
  id: string
  bankId: string
  bank: string
  name: string
  kinds: Kind[]
  amountMax: number
  rateMin: number
  rateMax: number
  months: number[]
  downPct: number
  approvalDays: number
  rules: { grabMonths: number; minRating: number; maxShare: number; minEarnings: number }
  docs: string[]
}

export type Model = { id: string; makerId: string; maker: string; kind: Kind; name: string; range: number | null; battery: number | null; price: number }

/** What an EV maker offers for one model besides selling it. */
export type Offer = {
  id: string
  makerId: string
  maker: string
  modelId: string
  rent: { daily: number } | null
  rtb: { daily: number; months: number } | null // rent to buy: the EV is the driver's after the last payment
  trialDays: number
  deposit: number
}
export type MakerPlan = 'rent' | 'rtb'

/** The daily amount for one maker option. */
export const makerDaily = (o: Offer, plan: MakerPlan) => (plan === 'rent' ? (o.rent?.daily ?? 0) : (o.rtb?.daily ?? 0))

function monthly(amount: number, ratePct: number, term: number) {
  const r = ratePct / 100 / 12
  return r === 0 ? amount / term : (amount * r) / (1 - (1 + r) ** -term)
}
export const daily = (amount: number, ratePct: number, term: number) => monthly(amount, ratePct, term) / 30

export type Package = {
  product: Product
  model: Model
  term: number
  loan: number
  down: number
  low: number // daily at the lowest rate
  high: number // daily at the highest rate
  interest: [number, number]
  total: number // down + every repayment, at the middle rate
  share: number // of daily earnings, at the highest rate
  fails: [text: string, vars?: Record<string, string | number>][] // why it doesn't fit yet; empty when the driver can apply
  why: string[] // short reasons it suits the driver
}

/** One package: the product for this vehicle and term. */
export function packageOf(product: Product, model: Model, term: number, cash: number | null, me: GrabRecord): Package {
  const loan = Math.min(model.price * (1 - product.downPct / 100), product.amountMax)
  const down = model.price - loan
  const low = daily(loan, product.rateMin, term)
  const high = daily(loan, product.rateMax, term)
  const mid = (product.rateMin + product.rateMax) / 2
  const interest: [number, number] = [monthly(loan, product.rateMin, term) * term - loan, monthly(loan, product.rateMax, term) * term - loan]
  const share = high / me.avgDaily
  const r = product.rules
  const fails: Package['fails'] = []
  if (me.grabMonths < r.grabMonths) fails.push(['Drive with Grab {n} months first', { n: r.grabMonths }])
  if (me.rating < r.minRating) fails.push(['Needs a rating of {n}', { n: r.minRating.toFixed(1) }])
  if (me.avgMonthly < r.minEarnings) fails.push(['Needs {amt} a month from Grab', { amt: usd(r.minEarnings) }])
  if (share > r.maxShare) fails.push(['Repayment above {n}% of your earnings', { n: Math.round(r.maxShare * 100) }])
  if (cash !== null && down > cash) fails.push(['Needs {amt} up front', { amt: usd(down) }])
  return { product, model, term, loan, down, low, high, interest, total: down + monthly(loan, mid, term) * term, share, fails, why: [] }
}

/**
 * Every package for this EV, best first. For each product the term is the shortest one whose
 * repayment stays comfortable (under a quarter of earnings), else the shortest that fits the bank's limit.
 * Packages the driver can apply for come first, cheapest in total; the top 3 get a reason each.
 */
export function rankPackages(products: Product[], model: Model, cash: number | null, me: GrabRecord) {
  const all = products
    .filter((p) => p.kinds.includes(model.kind))
    .map((p) => {
      const terms = [...p.months].sort((a, b) => a - b).map((t) => packageOf(p, model, t, cash, me))
      const ok = terms.filter((x) => x.share <= p.rules.maxShare)
      return ok.find((x) => x.share <= Math.min(0.25, p.rules.maxShare)) ?? ok[0] ?? terms[terms.length - 1]
    })
  const fit = all.filter((x) => !x.fails.length).sort((a, b) => a.total - b.total || a.product.approvalDays - b.product.approvalDays)
  const other = all.filter((x) => x.fails.length).sort((a, b) => a.fails.length - b.fails.length || a.total - b.total)
  const top = fit.slice(0, 3)
  const cheapest = Math.min(...top.map((x) => x.total))
  const lowestDay = Math.min(...top.map((x) => x.low))
  const fastest = Math.min(...top.map((x) => x.product.approvalDays))
  const leastDown = Math.min(...top.map((x) => x.down))
  for (const x of top) {
    // "Lowest" and "fastest" only mean something next to another package
    if (top.length > 1) {
      if (x.total === cheapest) x.why.push('Lowest total cost')
      if (x.low === lowestDay) x.why.push('Lowest daily payment')
      if (x.down === leastDown && x.down) x.why.push('Least to pay up front')
      if (x.product.approvalDays === fastest) x.why.push('Fastest decision')
    }
    if (!x.down) x.why.push('Nothing to pay up front')
    if (!x.product.docs.includes('guarantor')) x.why.push('No guarantor needed')
  }
  return { fit, other }
}

export const usd = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
export const usd2 = (n: number) => '$' + n.toFixed(2)
export const rateText = (p: Product) => (p.rateMin === p.rateMax ? `${p.rateMin}%` : `${p.rateMin}–${p.rateMax}%`)
