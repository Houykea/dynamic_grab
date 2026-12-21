// Loan packages for the driver: the loan products banks publish on the Grab website (partner portal)
// and Grab approves, turned into "what you pay, what you need" for one vehicle.
// The sample catalog below is the portal's sample data (src/partner/data.ts): change both together.
// It is used when the Grab website can't be reached, e.g. on the hosted demo.
import type { EvType } from './partners'

export type Kind = 'tuk-tuk' | 'moto' | 'car'
export const KIND_OF: Record<EvType, Kind> = { tuktuk: 'tuk-tuk', moto: 'moto', car: 'car' }

export type LoanDoc = 'id' | 'family' | 'licence' | 'earnings' | 'statement' | 'quote' | 'insurance' | 'guarantor' | 'collateral'
export const DOCS: Record<LoanDoc, [label: string, who: 'you' | 'grab' | 'maker']> = {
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

/** A loan product as the Grab website keeps it (same fields as src/partner/data.ts LoanTerms). */
export type Product = {
  id: string
  bankId: string
  bank: string
  name: string
  kinds: Kind[]
  amountMin: number
  amountMax: number
  rateMin: number
  rateMax: number
  months: number[]
  downPct: number
  collateral: boolean
  guarantor: boolean
  approvalDays: number
  rules: { ageMin: number; ageMax: number; grabMonths: number; minRating: number; maxShare: number }
  docs: LoanDoc[]
}

export type Model = { id: string; maker: string; kind: Kind; name: string; range: number; battery: number; price: number }

const base = { collateral: false, guarantor: false }
export const SAMPLE_PRODUCTS: Product[] = [
  { ...base, id: 'LP-1', bankId: 'p-aba', bank: 'ABA Bank', name: 'EV Tuk-tuk Smart Loan', kinds: ['tuk-tuk'], amountMin: 2000, amountMax: 6000, rateMin: 7, rateMax: 9, months: [24, 36, 48], downPct: 10, approvalDays: 2, rules: { ageMin: 20, ageMax: 60, grabMonths: 6, minRating: 4.6, maxShare: 0.35 }, docs: ['id', 'family', 'licence', 'earnings', 'statement', 'quote'] },
  { ...base, id: 'LP-3', bankId: 'p-amk', bank: 'AMK Bank', name: 'AMK EV Loan', kinds: ['tuk-tuk', 'moto', 'car'], amountMin: 500, amountMax: 50000, rateMin: 8, rateMax: 8, months: [12, 24, 36, 48, 60], downPct: 20, approvalDays: 3, rules: { ageMin: 18, ageMax: 60, grabMonths: 12, minRating: 4.5, maxShare: 0.4 }, docs: ['id', 'family', 'licence', 'earnings', 'quote'] },
  { ...base, guarantor: true, id: 'LP-4', bankId: 'p-acleda', bank: 'ACLEDA Bank', name: 'ACLEDA EV Lease', kinds: ['tuk-tuk', 'car'], amountMin: 1000, amountMax: 60000, rateMin: 10, rateMax: 10, months: [12, 24, 36, 48, 60], downPct: 20, approvalDays: 5, rules: { ageMin: 18, ageMax: 65, grabMonths: 6, minRating: 4.5, maxShare: 0.35 }, docs: ['id', 'family', 'licence', 'earnings', 'statement', 'quote', 'insurance', 'guarantor'] },
  { ...base, id: 'LP-5', bankId: 'p-wing', bank: 'Wing Bank', name: 'Wing E-moto Loan', kinds: ['moto'], amountMin: 300, amountMax: 5000, rateMin: 11, rateMax: 14, months: [12, 24], downPct: 0, approvalDays: 1, rules: { ageMin: 18, ageMax: 55, grabMonths: 3, minRating: 4.3, maxShare: 0.3 }, docs: ['id', 'family', 'earnings', 'quote'] },
  { ...base, id: 'LP-6', bankId: 'p-cimb', bank: 'CIMB Bank', name: 'CIMB EV Car Loan', kinds: ['car'], amountMin: 10000, amountMax: 80000, rateMin: 9, rateMax: 11, months: [36, 48, 60], downPct: 20, approvalDays: 5, rules: { ageMin: 21, ageMax: 60, grabMonths: 12, minRating: 4.7, maxShare: 0.35 }, docs: ['id', 'family', 'licence', 'earnings', 'statement', 'quote', 'insurance'] },
]

export const SAMPLE_MODELS: Model[] = [
  { id: 'm-tuk', maker: 'Oinion', kind: 'tuk-tuk', name: 'Oinion EV tuk-tuk', range: 120, battery: 7.2, price: 4800 },
  { id: 'm-moto', maker: 'Oinion', kind: 'moto', name: 'Oinion EV moto', range: 90, battery: 3.6, price: 2100 },
  { id: 'm-dolphin', maker: 'BYD', kind: 'car', name: 'BYD Dolphin', range: 340, battery: 44.9, price: 24900 },
]

/** What a manufacturer offers for one model (same fields as src/partner/data.ts MakerOffer). */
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

export const SAMPLE_OFFERS: Offer[] = [
  { id: 'MO-1', makerId: 'p-oinion', maker: 'Oinion', modelId: 'm-tuk', rent: { daily: 5 }, rtb: { daily: 6.2, months: 30 }, trialDays: 7, deposit: 0 },
  { id: 'MO-2', makerId: 'p-oinion', maker: 'Oinion', modelId: 'm-moto', rent: { daily: 2.5 }, rtb: { daily: 3.1, months: 24 }, trialDays: 7, deposit: 0 },
  { id: 'MO-3', makerId: 'p-byd', maker: 'BYD', modelId: 'm-dolphin', rent: { daily: 22 }, rtb: { daily: 17.5, months: 60 }, trialDays: 3, deposit: 500 },
]

/** The daily amount for one maker option. */
export const makerDaily = (o: Offer, plan: MakerPlan) => (plan === 'rent' ? (o.rent?.daily ?? 0) : (o.rtb?.daily ?? 0))

/** This driver as Grab knows them: same numbers as the income report. Age is checked by the bank on the ID card. */
export const ME = { grabMonths: 45, rating: 5.0, avgDaily: 24 } // USD a day, about ៛96,000

export function monthly(amount: number, ratePct: number, term: number) {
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
  fails: string[] // why it doesn't fit yet; empty when the driver can apply
  why: string[] // short reasons it suits the driver
}

/** One package: the product for this vehicle and term. */
export function packageOf(product: Product, model: Model, term: number, cash: number | null, me = ME): Package {
  const loan = Math.min(model.price * (1 - product.downPct / 100), product.amountMax)
  const down = model.price - loan
  const low = daily(loan, product.rateMin, term)
  const high = daily(loan, product.rateMax, term)
  const mid = (product.rateMin + product.rateMax) / 2
  const interest: [number, number] = [monthly(loan, product.rateMin, term) * term - loan, monthly(loan, product.rateMax, term) * term - loan]
  const share = high / me.avgDaily
  const r = product.rules
  const fails: string[] = []
  if (loan < product.amountMin) fails.push('The vehicle costs less than their smallest loan')
  if (me.grabMonths < r.grabMonths) fails.push(`Drive with Grab ${r.grabMonths} months first`)
  if (me.rating < r.minRating) fails.push(`Needs a rating of ${r.minRating.toFixed(1)}`)
  if (share > r.maxShare) fails.push(`Repayment above ${Math.round(r.maxShare * 100)}% of your earnings`)
  if (cash !== null && down > cash) fails.push(`Needs $${Math.round(down).toLocaleString('en-US')} up front`)
  return { product, model, term, loan, down, low, high, interest, total: down + monthly(loan, mid, term) * term, share, fails, why: [] }
}

/**
 * Every package for this vehicle, best first. For each product the term is the shortest one whose
 * repayment stays comfortable (under a quarter of earnings), else the shortest that fits the bank's limit.
 * Packages the driver can apply for come first, cheapest in total; the top 3 get a reason each.
 */
export function rankPackages(products: Product[], models: Model[], kind: Kind, cash: number | null, me = ME) {
  const model = models.find((m) => m.kind === kind)
  if (!model) return { model: null, fit: [], other: [] }
  const all = products
    .filter((p) => p.kinds.includes(kind))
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
    if (x.total === cheapest) x.why.push('Lowest total cost')
    if (x.low === lowestDay) x.why.push('Lowest daily payment')
    if (x.down === leastDown) x.why.push(x.down ? 'Least to pay up front' : 'Nothing to pay up front')
    if (x.product.approvalDays === fastest) x.why.push('Fastest decision')
    if (!x.product.collateral && !x.product.guarantor) x.why.push('No guarantor needed')
  }
  return { model, fit, other }
}

export const usd = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
export const usd2 = (n: number) => '$' + n.toFixed(2)
export const rateText = (p: Product) => (p.rateMin === p.rateMax ? `${p.rateMin}%` : `${p.rateMin}–${p.rateMax}%`)
