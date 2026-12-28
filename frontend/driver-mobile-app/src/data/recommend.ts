// Loan or rent: which way to get an EV suits this driver, worked out from their Grab record.
//
// What we look at, and why:
//   1. Daily earnings (Grab record, average of the last months). A daily payment should stay under
//      SAFE_SHARE of it, so a slow day still leaves money for food, charging and family.
//   2. How steady the earnings are: the coefficient of variation (CV = standard deviation / average)
//      of monthly earnings. Above STEADY_CV a fixed loan payment is risky: renting can be stopped.
//   3. Time with Grab. Under MIN_MONTHS the record is short and banks often say no.
//   4. Total cost to own. A loan usually costs less in total than rent to buy, so when a loan fits
//      and the earnings are steady, owning by loan is the better deal.
// Every number shown to the driver is an estimate; the bank or maker decides.
import type { GrabRecord } from '@/lib/api'
import { makerDaily, rankPackages, type MakerPlan, type Model, type Offer, type Package, type Product } from './loans'

export const SAFE_SHARE = 0.25 // at most a quarter of what the driver earns a day
export const STEADY_CV = 0.25
export const MIN_MONTHS = 12

export type Path = 'bank' | 'maker'
export type Reason = [text: string, vars?: Record<string, string | number>]
export type Advice = { path: Path; reasons: Reason[]; loan?: Package; plan?: MakerPlan }

/** How much monthly earnings move around: 0 = the same every month. */
export function variation(monthly: { earnings_usd: number }[]) {
  const xs = monthly.map((m) => m.earnings_usd).filter((x) => x > 0)
  if (xs.length < 2) return 0
  const avg = xs.reduce((a, b) => a + b, 0) / xs.length
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - avg) ** 2, 0) / xs.length)
  return avg ? sd / avg : 0
}

/** Share of daily earnings a daily payment takes. */
export const shareOf = (daily: number, me: GrabRecord) => (me.avgDaily > 0 ? daily / me.avgDaily : 1)

/** Rent or rent to buy, for this driver. */
export function bestPlan(o: Offer, me: GrabRecord): MakerPlan | undefined {
  const plans = (['rtb', 'rent'] as const).filter((p) => (p === 'rent' ? o.rent : o.rtb))
  const steady = variation(me.monthly) <= STEADY_CV && me.grabMonths >= MIN_MONTHS
  // Rent to buy makes the EV theirs, but only when its daily payment is safe and earnings are steady
  return plans.find((p) => p === 'rtb' && steady && shareOf(makerDaily(o, p), me) <= SAFE_SHARE) ?? plans.find((p) => p === 'rent') ?? plans[0]
}

export function recommend(products: Product[], offers: Offer[], model: Model, me: GrabRecord): Advice {
  const loan = rankPackages(products, model, null, me).fit[0]
  const offer = offers.find((o) => o.modelId === model.id)
  const plan = offer && bestPlan(offer, me)
  const cv = variation(me.monthly)
  const rentDaily = offer && plan ? makerDaily(offer, plan) : null

  if (!loan && !offer) return { path: 'bank', reasons: [['No bank or maker offers this EV to you yet.']] }
  if (!loan) return { path: 'maker', plan, reasons: [['No bank loan fits you yet. Renting needs no bank.']] }
  if (!offer) return { path: 'bank', loan, reasons: [['Only banks offer this EV.']] }

  const loanShare = shareOf(loan.high, me)
  if (me.grabMonths < MIN_MONTHS)
    return { path: 'maker', plan, loan, reasons: [['You have driven with Grab for {n} months. Banks like 12 or more.', { n: me.grabMonths }], ['Renting lets you start now and build your record.']] }
  if (cv > STEADY_CV)
    return { path: 'maker', plan, loan, reasons: [['Your earnings change a lot from month to month ({n}%).', { n: Math.round(cv * 100) }], ['Renting can be stopped if a month is slow. A loan cannot.']] }
  if (loanShare > SAFE_SHARE && rentDaily !== null && shareOf(rentDaily, me) < loanShare)
    return { path: 'maker', plan, loan, reasons: [['A loan would take {n}% of what you earn a day.', { n: Math.round(loanShare * 100) }], ['Renting costs less each day.']] }
  return {
    path: 'bank',
    plan,
    loan,
    reasons: [
      ['Your earnings are steady and you have {n} months with Grab.', { n: me.grabMonths }],
      ['The loan takes about {n}% of what you earn a day, and the EV becomes yours.', { n: Math.round(loanShare * 100) }],
    ],
  }
}
