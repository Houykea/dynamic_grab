// What each loan and rental costs one driver, and what still stops them. Plain sums, no database:
// the assistant quotes these numbers and never works any out itself.
const cents = (n) => Math.round(n * 100) / 100
const percent = (n) => Math.round(n * 1000) / 10

/** The monthly repayment of a loan. */
export const monthly = (amount, ratePct, term) => {
  const r = ratePct / 100 / 12
  return r === 0 ? amount / term : (amount * r) / (1 - (1 + r) ** -term)
}

/** The months this driver may choose. A bank may ask higher earnings for some. */
export const monthsFor = (product, record) => {
  const tenors = product.rules.tenors
  if (!tenors || !record) return product.months
  const rule = tenors.filter((r) => record.avgMonthly >= r.from).sort((a, b) => b.from - a.from)[0]
  return product.months.filter((m) => rule?.months.includes(m))
}

/** One loan for one EV and term. Without Grab's record, nobody can say yet if the driver can get it. */
export function loanOption(product, model, term, record, cash = null) {
  const amount = cents(Math.min(model.price * (1 - product.downPct / 100), product.amountMax))
  const down = cents(model.price - amount)
  const low = monthly(amount, product.rateMin, term)
  const high = monthly(amount, product.rateMax, term)
  const r = product.rules
  const fee = product.fee ? cents(Math.max((amount * product.fee.pct) / 100, product.fee.min)) : 0
  const missing = []
  if (product.amountMin && amount < product.amountMin) missing.push(`the bank only lends $${product.amountMin} or more`)
  if (record) {
    if (!monthsFor(product, record).includes(term)) missing.push('the bank asks for higher earnings for this loan length')
    if (record.grabMonths < r.grabMonths) missing.push(`needs ${r.grabMonths} months with Grab, has ${record.grabMonths}`)
    if (record.rating < r.minRating) missing.push(`needs a rating of ${r.minRating}, has ${record.rating}`)
    if (record.avgMonthly < r.minEarnings) missing.push(`needs to earn $${r.minEarnings} a month, earns $${record.avgMonthly}`)
    if (high / 30 + (record.owedDaily ?? 0) > record.avgDaily * r.maxShare) missing.push(`the payment is more than ${percent(r.maxShare)}% of daily earnings`)
  }
  return {
    term_months: term,
    loan_usd: amount,
    pay_first_usd: down,
    fee_usd: fee,
    daily_usd: { lowest: cents(low / 30), highest: cents(high / 30) },
    monthly_usd: { lowest: cents(low), highest: cents(high) },
    total_paid_usd: { lowest: cents(down + fee + low * term), highest: cents(down + fee + high * term) },
    share_of_earnings_pct: record?.avgDaily ? percent(high / 30 / record.avgDaily) : null,
    meets_bank_rules: record ? !missing.length : null,
    missing,
    has_enough_cash_first: cash === null ? null : cash >= down,
  }
}

/** Every way to get each EV of one kind. */
export function compareOptions({ products, models, offers }, record, kind, cash = null) {
  const share = (daily) => (record?.avgDaily ? percent(daily / record.avgDaily) : null)
  return models
    .filter((m) => m.kind === kind)
    .map((m) => {
      const o = offers.find((x) => x.modelId === m.id)
      return {
        model_id: m.id,
        model: m.name,
        maker: m.maker,
        price_usd: m.price,
        range_km: m.range,
        battery_warranty_months: m.warranty,
        rent: o?.rent ? { daily_usd: o.rent.daily, deposit_usd: o.deposit, trial_days: o.trialDays, share_of_earnings_pct: share(o.rent.daily), driver_owns_it: false } : null,
        rent_to_buy: o?.rtb
          ? { daily_usd: o.rtb.daily, months: o.rtb.months, deposit_usd: o.deposit, trial_days: o.trialDays, total_of_daily_payments_usd: cents(o.rtb.daily * o.rtb.months * 30), share_of_earnings_pct: share(o.rtb.daily), driver_owns_it: 'after the last payment' }
          : null,
        loans: products
          .filter((p) => p.kinds.includes(m.kind))
          .map((p) => ({
            product_id: p.id,
            bank: p.bank,
            loan: p.name,
            interest_pct_a_year: { lowest: p.rateMin, highest: p.rateMax },
            interest_can_be_higher: !!p.rateFrom,
            answer_days: p.approvalDays,
            papers: p.docs,
            terms: [...p.months].sort((a, b) => a - b).map((term) => loanOption(p, m, term, record, cash)),
          })),
      }
    })
}
