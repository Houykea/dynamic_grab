// The loans, rentals and EVs that banks and EV makers offer, turned into
// "what you pay, what you need" for one driver and one EV.
import type { GrabRecord } from '@/lib/api'

export type Kind = 'tuk-tuk' | 'moto' | 'car'
export const KIND_LABEL: Record<Kind, string> = { 'tuk-tuk': 'Tuk-tuk', moto: 'Moto', car: 'Car' }

export type LoanDoc = 'id' | 'selfie' | 'family' | 'licence' | 'earnings' | 'income' | 'statement' | 'quote' | 'insurance' | 'guarantor' | 'collateral'
const DOCS: Record<LoanDoc, [label: string, who: 'you' | 'grab' | 'maker']> = {
  id: ['National ID card or passport', 'you'],
  selfie: ['A photo of your face', 'you'],
  family: ['Family book or residence book', 'you'],
  licence: ['Driving licence', 'you'],
  earnings: ['Grab earnings report', 'grab'],
  income: ['Pay slip, bank statement or work contract', 'you'],
  statement: ['Bank statement, last 6 months', 'you'],
  quote: ['Price paper for the EV', 'maker'],
  insurance: ['Vehicle insurance', 'you'],
  guarantor: ['ID card and signed letter from someone who backs you', 'you'],
  collateral: ['Land or house title', 'you'],
}

/** The documents a bank asks for. One the app has no words for is shown as the bank wrote it. */
export const docOf = (d: string) => DOCS[d as LoanDoc] ?? ([d.charAt(0).toUpperCase() + d.slice(1), 'you'] as const)

/** How long a driver may borrow, by what they earn a month with Grab. */
export type TenorRule = { from: number; months: number[] }

/** A bank's loan, as the bank set it in the partner portal. */
export type Product = {
  id: string
  bankId: string
  bank: string
  name: string
  kinds: Kind[]
  amountMax: number
  /** The smallest loan the bank gives */
  amountMin?: number
  rateMin: number
  rateMax: number
  months: number[]
  downPct: number
  /** null: the bank does not say */
  approvalDays: number | null
  /** true: the bank does not publish its interest, so the rate here is only our estimate */
  rateEstimate?: boolean
  /** true: the bank only says "from" this rate, so the driver's own can be higher */
  rateFrom?: boolean
  /** Paid once to the bank: a part of the loan, and never less than `min` dollars */
  fee?: { pct: number; min: number }
  rules: { grabMonths: number; minRating: number; maxShare: number; minEarnings: number; tenors?: TenorRule[] }
  docs: string[]
  /** Where the driver signs. Without it the app only helps to find a branch */
  office?: { address: string; phone: string }
  /** What the lender says about its loan in public. `confirmed`: read on the lender's own page. `publishedFor`: the vehicles it names */
  info?: { confirmed: boolean; publishedFor: Kind[]; notes: [text: string, vars?: Record<string, string | number>][]; source?: string }
}

export type Model = { id: string; makerId: string; maker: string; kind: Kind; name: string; range: number | null; battery: number | null; warranty: number | null; price: number }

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
const daily = (amount: number, ratePct: number, term: number) => monthly(amount, ratePct, term) / 30

/** One thing the bank asks for, next to what this driver has. */
export type Check = { pass: boolean; text: string; vars: Record<string, string | number>; you: string; youVars: Record<string, string | number> }

/** The rule for this driver: the highest one their earnings reach. undefined: this loan has no such rules. */
export const tenorRule = (p: Product, me: GrabRecord) => p.rules.tenors?.filter((r) => me.avgMonthly >= r.from).sort((a, b) => b.from - a.from)[0]

/** The months of this loan that the driver may choose, shortest first. */
export function monthsFor(p: Product, me: GrabRecord) {
  const months = [...p.months].sort((a, b) => a - b)
  if (!p.rules.tenors) return months
  const rule = tenorRule(p, me)
  return months.filter((m) => rule?.months.includes(m))
}

export type Package = {
  product: Product
  model: Model
  term: number
  loan: number
  down: number
  low: number // daily at the lowest rate
  high: number // daily at the highest rate
  interest: [number, number]
  fee: number // paid once to the bank
  total: number // down + fee + every repayment, at the middle rate
  share: number // of daily earnings, at the highest rate
  fails: [text: string, vars?: Record<string, string | number>][] // why it doesn't fit yet; empty when the driver can apply
  why: string[] // short reasons it suits the driver
  checks: Check[] // every condition, met or not
}

/** One package: the product for this vehicle and term. */
export function packageOf(product: Product, model: Model, term: number, cash: number | null, me: GrabRecord): Package {
  const loan = Math.min(model.price * (1 - product.downPct / 100), product.amountMax)
  const down = model.price - loan
  const low = daily(loan, product.rateMin, term)
  const high = daily(loan, product.rateMax, term)
  const mid = (product.rateMin + product.rateMax) / 2
  const interest: [number, number] = [monthly(loan, product.rateMin, term) * term - loan, monthly(loan, product.rateMax, term) * term - loan]
  const share = (high + (me.owedDaily ?? 0)) / me.avgDaily
  const r = product.rules
  const fee = product.fee ? Math.max((loan * product.fee.pct) / 100, product.fee.min) : 0
  const fails: Package['fails'] = []
  if (me.grabMonths < r.grabMonths) fails.push(['You need {n} months with Grab first', { n: r.grabMonths }])
  if (me.rating < r.minRating) fails.push(['You need a rating of {n}', { n: r.minRating.toFixed(1) }])
  if (me.avgMonthly < r.minEarnings) fails.push(['You need to earn {amt} a month with Grab', { amt: usd(r.minEarnings) }])
  if (product.amountMin && loan < product.amountMin) fails.push(['This bank only lends {amt} or more', { amt: usd(product.amountMin) }])
  const allowed = monthsFor(product, me)
  if (!allowed.length) fails.push(['No loan length here fits what you earn'])
  else if (!allowed.includes(term)) fails.push(['With what you earn, you can choose {l} months', { l: allowed.join(', ') }])
  if (share > r.maxShare) fails.push(['It costs more than {n}% of what you earn', { n: Math.round(r.maxShare * 100) }])
  if (cash !== null && down > cash) fails.push(['You need {amt} first', { amt: usd(down) }])
  const checks: Check[] = []
  const check = (pass: boolean, text: string, vars: Check['vars'], you: string, youVars: Check['youVars']) => checks.push({ pass, text, vars, you, youVars })
  if (r.grabMonths) check(me.grabMonths >= r.grabMonths, 'Driving with Grab {n}+ months', { n: r.grabMonths }, 'You: {n} months', { n: me.grabMonths })
  if (r.minRating) check(me.rating >= r.minRating, 'Rating {n}+', { n: r.minRating.toFixed(1) }, 'You: {n}', { n: me.rating.toFixed(1) })
  check(share <= r.maxShare, 'It costs less than {n}% of what you earn', { n: Math.round(r.maxShare * 100) }, 'You: about {n}% of {amt} a day', { n: Math.round(share * 100), amt: usd(me.avgDaily) })
  if (r.minEarnings) check(me.avgMonthly >= r.minEarnings, 'Earning {amt}+ a month with Grab', { amt: usd(r.minEarnings) }, 'You: {n}', { n: usd(me.avgMonthly) })
  if (cash !== null && down > 0) check(down <= cash, 'Pay {amt} first', { amt: usd(down) }, 'You: up to {n}', { n: usd(cash) })
  if (product.amountMin) check(loan >= product.amountMin, 'A loan of {amt} or more', { amt: usd(product.amountMin) }, 'This loan: {n}', { n: usd(loan) })
  if (!allowed.includes(term)) check(false, 'A loan length that fits what you earn', {}, 'You earn about {amt} a month with Grab.', { amt: usd(me.avgMonthly) })
  return { product, model, term, loan, down, low, high, interest, fee, total: down + fee + monthly(loan, mid, term) * term, share, fails, why: [], checks }
}

/** The bank says it lends for this kind of vehicle. If not, the driver has to ask first. */
export const lendsFor = (p: Product, kind: Kind) => !p.info || p.info.publishedFor.includes(kind)

/** The lender itself published these numbers, for this kind of vehicle. Only then may the app call a loan the cheapest. */
const sure = (x: Package) => !x.product.rateEstimate && !x.product.rateFrom && x.product.info?.confirmed !== false && lendsFor(x.product, x.model.kind)

/** What each bank asks a day at its lowest rate and longest term, for a driver Grab has not checked yet. */
export const lowDailies = (products: Product[], model: Model) =>
  products.filter((p) => p.kinds.includes(model.kind)).map((p) => daily(Math.min(model.price * (1 - p.downPct / 100), p.amountMax), p.rateMin, Math.max(...p.months)))

/**
 * Every package for this EV, best first. For each product the term is the shortest one whose
 * repayment stays comfortable (under a quarter of earnings), else the shortest that fits the bank's limit.
 * Packages the driver can apply for come first, cheapest in total; the top 3 get a reason each.
 */
export function rankPackages(products: Product[], model: Model, cash: number | null, me: GrabRecord) {
  const all = products
    .filter((p) => p.kinds.includes(model.kind))
    .map((p) => {
      const mine = monthsFor(p, me)
      const terms = (mine.length ? mine : [...p.months].sort((a, b) => a - b)).map((t) => packageOf(p, model, t, cash, me))
      const ok = terms.filter((x) => x.share <= p.rules.maxShare)
      return ok.find((x) => x.share <= Math.min(0.25, p.rules.maxShare)) ?? ok[0] ?? terms[terms.length - 1]
    })
  const days = (x: Package) => x.product.approvalDays ?? Infinity
  // First the banks that say they lend for this kind of vehicle, then the ones whose numbers are certain
  const trust = (x: Package) => (lendsFor(x.product, x.model.kind) ? 2 : 0) + (sure(x) ? 1 : 0)
  const fit = all.filter((x) => !x.fails.length).sort((a, b) => trust(b) - trust(a) || a.total - b.total || days(a) - days(b))
  const other = all.filter((x) => x.fails.length).sort((a, b) => a.fails.length - b.fails.length || a.total - b.total)
  const top = fit.slice(0, 3)
  const cheapest = Math.min(...top.map((x) => x.total))
  const lowestDay = Math.min(...top.map((x) => x.low))
  const fastest = Math.min(...top.map(days))
  const leastDown = Math.min(...top.map((x) => x.down))
  for (const x of top) {
    if (x.product.info && lendsFor(x.product, x.model.kind)) x.why.push('This bank lends for this kind of EV')
    // "Lowest" and "fastest" only mean something next to another package
    if (top.length > 1) {
      if (x.total === cheapest && sure(x)) x.why.push('Cheapest in total')
      if (x.low === lowestDay && sure(x)) x.why.push('Cheapest each day')
      if (x.down === leastDown && x.down) x.why.push('Pay the least first')
      if (days(x) === fastest && fastest < Infinity) x.why.push('Fastest answer')
    }
    if (!x.down) x.why.push('Nothing to pay first')
    if (!x.product.info && !x.product.docs.includes('guarantor')) x.why.push('No one has to sign for you')
  }
  return { fit, other }
}

export const usd = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
export const usd2 = (n: number) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** "~" marks our own estimate, "+" a rate that starts there. */
export const rateText = (p: Product) => (p.rateEstimate ? '~' : '') + (p.rateMin === p.rateMax ? `${p.rateMin}%` : `${p.rateMin}–${p.rateMax}%`) + (p.rateFrom ? '+' : '')
