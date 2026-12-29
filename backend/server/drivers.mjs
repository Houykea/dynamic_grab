// The driver app's data: what one driver may see and ask for.
// Everything about the driver comes from their account, never from what the app sends.
import { Problem, q, transaction } from './db.mjs'
import { monthly, monthsFor } from './options.mjs'
import { repaymentsOf } from './payments.mjs'
import { approveDrivers } from './records.mjs'

const KIND = { tuktuk: 'tuk-tuk', moto: 'moto', car: 'car' }
const DOC = { national_id: 'id', family_book: 'family', driver_licence: 'licence', bank_statement: 'statement', insurance: 'insurance', income: 'income', guarantor: 'guarantor', collateral: 'collateral' }
const STAGE = {
  sent_to_bank: 'bank_review',
  bank_review: 'bank_review',
  sent_to_maker: 'maker_review',
  approved: 'ordered',
  ordered: 'ordered',
  preparing: 'prep',
  ready: 'ready',
  handed_over: 'active',
  rejected: 'declined',
  cancelled: 'cancelled',
}
const ENDED = ['rejected', 'cancelled', 'handed_over']
// Cancelled after a yes: the EV maker stopped it, and the driver is told so
const stopped = (a) => a.status === 'cancelled' && !!a.decided_at && !a.driver_cancelled

/** What the driver already pays each day for EVs they have. */
async function owedDailyOf(grabDriverId) {
  const rows = await q(
    `select a.id from applications a join drivers d on d.id = a.driver_id where d.grab_driver_id = $1 and a.status = 'handed_over' and a.ended_on is null and not a.is_test`,
    [grabDriverId],
  )
  const owing = [...(await repaymentsOf(rows.map((r) => r.id))).values()].filter((r) => r.left === null || r.left > 0)
  return Math.round(owing.reduce((sum, r) => sum + r.daily, 0) * 100) / 100
}
const portalId = (licence) => licence.replace(/^PORTAL-/, '')
const LIVE = `p.status = 'approved' and p.live_enabled_at is not null`

/* ---------------- what partners offer, straight from what they saved ---------------- */
async function catalog() {
  const [loans, evs] = await Promise.all([
    q(`select l.id, p.licence_no, p.legal_name as bank, l.name, l.rate_min_pct::float8 as rate_min, l.rate_max_pct::float8 as rate_max, l.term_months, l.max_amount_usd::float8 as max_amount,
         l.min_months_on_grab, l.min_monthly_earnings_usd::float8 as min_earnings, l.documents_needed, l.down_payment_pct::float8 as down, l.max_share_pct::float8 as share,
         l.min_rating::float8 as min_rating, l.answer_days, l.vehicle_types,
         l.min_amount_usd::float8 as min_amount, l.fee_pct::float8 as fee_pct, l.fee_min_usd::float8 as fee_min, l.rate_from, l.tenor_rules, l.notes, l.source_url, l.rate_estimate, l.terms_confirmed, l.published_kinds
       from loan_products l join partners p on p.id = l.bank_id where l.is_active and ${LIVE} order by l.created_at`),
    q(`select m.id, p.licence_no, p.legal_name as maker, m.model_name, m.vehicle_type, m.price_usd::float8 as price, m.rent_per_day_usd::float8 as rent, m.rtb_per_day_usd::float8 as rtb,
         m.rtb_months, m.trial_days, m.deposit_usd::float8 as deposit, m.range_km, m.battery_kwh::float8 as battery, m.battery_warranty_months as warranty
       from ev_models m join partners p on p.id = m.maker_id where m.is_active and m.stock > 0 and ${LIVE} order by m.price_usd`),
  ])
  return {
    products: loans.map((l) => ({
      id: l.id,
      bankId: portalId(l.licence_no),
      bank: l.bank,
      name: l.name,
      kinds: l.vehicle_types.map((v) => KIND[v]),
      amountMax: l.max_amount,
      rateMin: l.rate_min,
      rateMax: l.rate_max,
      months: l.term_months,
      downPct: l.down,
      approvalDays: l.answer_days,
      ...(l.min_amount ? { amountMin: l.min_amount } : {}),
      ...(l.fee_pct || l.fee_min ? { fee: { pct: l.fee_pct ?? 0, min: l.fee_min ?? 0 } } : {}),
      ...(l.rate_from ? { rateFrom: true } : {}),
      ...(l.rate_estimate ? { rateEstimate: true } : {}),
      // The bank's own words and link, shown as it wrote them
      ...(l.notes.length || l.source_url || !l.terms_confirmed || l.published_kinds ? { info: { confirmed: l.terms_confirmed, publishedFor: l.published_kinds ?? l.vehicle_types.map((v) => KIND[v]), notes: l.notes.map((n) => [n]), ...(l.source_url ? { source: l.source_url } : {}) } } : {}),
      rules: { grabMonths: l.min_months_on_grab, minRating: l.min_rating, maxShare: l.share / 100, minEarnings: l.min_earnings, ...(l.tenor_rules.length ? { tenors: l.tenor_rules } : {}) },
      // The names the app has its own words for; anything else is shown as the bank wrote it
      docs: ['earnings', 'quote', ...l.documents_needed.map((d) => DOC[d] ?? d.replaceAll('_', ' '))],
    })),
    models: evs.map((m) => ({ id: m.id, makerId: portalId(m.licence_no), maker: m.maker, kind: KIND[m.vehicle_type], name: m.model_name, range: m.range_km, battery: m.battery, warranty: m.warranty, price: m.price })),
    offers: evs
      .filter((m) => m.rent || (m.rtb && m.rtb_months))
      .map((m) => ({
        id: m.id,
        makerId: portalId(m.licence_no),
        maker: m.maker,
        modelId: m.id,
        rent: m.rent ? { daily: m.rent } : null,
        rtb: m.rtb && m.rtb_months ? { daily: m.rtb, months: m.rtb_months } : null,
        trialDays: m.trial_days,
        deposit: m.deposit,
      })),
  }
}

async function profileOf(account) {
  const read = async () => (await q(`select *, rating::float8 as rating from hosting.driver_profiles where account_id = $1`, [account.id]))[0]
  let p = await read()
  if (p.status !== 'verified') {
    await approveDrivers()
    p = await read()
  }
  const monthly = p.monthly_earnings ?? []
  const average = monthly.length ? monthly.reduce((sum, x) => sum + x.earnings_usd, 0) / monthly.length : 0
  const owedDaily = p.status === 'verified' ? await owedDailyOf(p.grab_driver_id) : 0
  return {
    name: account.name,
    phone: account.login,
    grabDriverId: p.grab_driver_id,
    area: p.area,
    vehicle: p.vehicle,
    record:
      p.status === 'verified'
        ? { grabMonths: p.months_on_grab, tripsPerMonth: p.trips_per_month, rating: p.rating, avgMonthly: Math.round(average * 100) / 100, avgDaily: average / 30, monthly, owedDaily, practice: p.is_practice, checkedAt: p.checked_at }
        : null,
  }
}

async function requestsOf(grabDriverId) {
  const rows = await q(
    `select a.id, a.plan, a.status, a.loan_amount_usd::float8 as amount, a.term_months as term, a.offered_rate_pct::float8 as rate, a.daily_payment_usd::float8 as loan_daily, a.payout_date::text as payout, a.decision_note as note, a.decided_at,
       a.rent_per_day_usd::float8 as daily, a.rtb_months, a.created_at, a.sent_at, a.updated_at, a.loan_product_id, a.ev_model_id, l.name as product, b.legal_name as bank, b.licence_no as bank_licence,
       a.ended_on::text as ended_on, a.signed_on::text as signed_on, a.driver_cancelled, (select coalesce(json_agg(f.slot), '[]') from hosting.driver_papers f where f.application_id = a.id) as sent_slots,
       m.model_name as model, m.vehicle_type, m.trial_days, m.deposit_usd::float8 as deposit, mk.legal_name as maker, mk.licence_no as maker_licence,
       h.handover_date::text as handover_date, h.plate_number,
       (select json_agg(json_build_object('status', s.new_data ->> 'status', 'at', s.at) order by s.at) from audit_log s
         where s.table_name = 'applications' and s.row_id = a.id and s.new_data ->> 'status' is distinct from s.old_data ->> 'status') as steps
     from applications a join drivers d on d.id = a.driver_id
     left join loan_products l on l.id = a.loan_product_id left join partners b on b.id = l.bank_id
     join ev_models m on m.id = a.ev_model_id join partners mk on mk.id = m.maker_id
     left join handovers h on h.application_id = a.id
     where d.grab_driver_id = $1 and not a.is_test and a.status <> 'draft' order by a.created_at desc`,
    [grabDriverId],
  )
  const repaid = await repaymentsOf(rows.map((a) => a.id))
  return rows.map((a) => ({
    id: a.id,
    plan: a.plan,
    stage: a.ended_on ? 'returned' : stopped(a) ? 'stopped' : STAGE[a.status],
    photos: a.sent_slots.length,
    sentSlots: a.sent_slots,
    partner: a.plan === 'loan' ? a.bank : a.maker,
    bankId: a.bank_licence && portalId(a.bank_licence),
    bank: a.bank ?? '',
    makerId: portalId(a.maker_licence),
    maker: a.maker,
    productId: a.loan_product_id,
    modelId: a.ev_model_id,
    model: a.model,
    kind: KIND[a.vehicle_type],
    loan: a.plan === 'loan' ? { amount: a.amount, term: a.term, rate: a.rate, daily: a.loan_daily, reason: a.note, payoutDate: a.payout, signedOn: a.signed_on } : null,
    offer: a.plan === 'loan' ? null : { daily: a.daily, months: a.rtb_months, trialDays: a.trial_days, deposit: a.deposit, reason: a.note, decided: !!a.decided_at },
    handover: a.handover_date ? { date: a.handover_date, plate: a.plate_number } : null,
    repayment: repaid.get(a.id) ?? null,
    canCancel: ['sent_to_bank', 'bank_review', 'sent_to_maker'].includes(a.status) || (a.plan === 'loan' && !a.signed_on && ['approved', 'ordered', 'preparing', 'ready'].includes(a.status)),
    sentAt: a.sent_at,
    updatedAt: a.updated_at,
    events: (a.steps ?? []).filter((s) => s.status !== 'draft').map((s) => (s.status === 'cancelled' && stopped(a) ? { ...s, status: 'stopped' } : s)),
  }))
}

export async function driverView(account) {
  const profile = await profileOf(account)
  const [offers, requests] = await Promise.all([catalog(), requestsOf(profile.grabDriverId)])
  return { profile, requests, ...offers }
}

/* ---------------- asking ---------------- */
/** Sends a request to the bank (loan) or EV maker (rent, rent to buy) the driver picked. */
export async function apply(account, m) {
  if (m.consent !== true) throw new Problem('Tick the box first.')
  const me = await profileOf(account)
  const rec = me.record
  if (!rec) throw new Problem('Your Grab record was not found. Contact Grab.')
  const { products, models, offers } = await catalog()
  const model = models.find((x) => x.id === m.modelId)
  if (!model) throw new Problem('This EV is not available now.')

  let plan
  let ask
  if (m.plan === 'loan') {
    const p = products.find((x) => x.id === m.productId)
    if (!p || !p.kinds.includes(model.kind)) throw new Problem('This loan is not available now.')
    if (!p.months.includes(m.term)) throw new Problem('Choose one of the bank’s loan terms.')
    const amount = Math.round(Math.min(model.price * (1 - p.downPct / 100), p.amountMax) * 100) / 100
    const daily = monthly(amount, p.rateMax, m.term) / 30
    if (p.amountMin && amount < p.amountMin) throw new Problem('This loan is too small for this bank.')
    if (!monthsFor(p, rec).includes(m.term)) throw new Problem('With what you earn, choose another loan length.')
    const r = p.rules
    if (rec.grabMonths < r.grabMonths || rec.rating < r.minRating || rec.avgMonthly < r.minEarnings || daily + rec.owedDaily > rec.avgDaily * r.maxShare)
      throw new Problem('You cannot get this loan yet. See what the bank asks for.')
    plan = 'loan'
    ask = { product: p.id, amount, term: m.term, daily: Math.round(daily * 100) / 100, to: p.bank }
  } else {
    const o = offers.find((x) => x.modelId === model.id)
    const deal = m.plan === 'rtb' ? o?.rtb : m.plan === 'rent' ? o?.rent : null
    if (!deal) throw new Problem('This offer is not available now.')
    plan = m.plan
    ask = { rent: deal.daily, months: plan === 'rtb' ? deal.months : null, days: plan === 'rtb' ? deal.months * 30 : 365, to: o.maker }
  }

  await transaction(async (sql) => {
    const [staff] = await sql(`select user_id from profiles where role = 'grab_staff' order by created_at limit 1`)
    const [driver] = await sql(
      `insert into drivers (grab_driver_id, full_name, phone, vehicle_type, province, created_by, is_test) values ($1, $2, $3, $4, $5, $6, false)
       on conflict (grab_driver_id) do update set full_name = excluded.full_name, phone = excluded.phone, vehicle_type = excluded.vehicle_type, province = excluded.province
       returning id`,
      [me.grabDriverId, me.name, me.phone, me.vehicle, me.area, staff.user_id],
    )
    // Locks this driver, so two quick taps make one request
    await sql(`select 1 from drivers where id = $1 for update`, [driver.id])
    const [busy] = await sql(`select 1 from applications where driver_id = $1 and status <> all($2::application_status[])`, [driver.id, ENDED])
    if (busy) throw new Problem('You already sent a request. Wait for the answer first.')
    const [report] = await sql(
      `insert into income_reports (driver_id, months_on_grab, trips_per_month, avg_monthly_earnings_usd, rating, source, monthly_earnings) values ($1, $2, $3, $4, $5, $7, $6) returning id`,
      [driver.id, rec.grabMonths, rec.tripsPerMonth, rec.avgMonthly, rec.rating, JSON.stringify(rec.monthly), rec.practice ? 'mock' : 'grab_api'], // mock: partners see it is practice data
    )
    const [app] = await sql(
      `insert into applications (driver_id, plan, loan_product_id, ev_model_id, income_report_id, loan_amount_usd, term_months, daily_payment_usd, rent_per_day_usd, rent_days, rtb_months, is_test)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, false) returning id`,
      [driver.id, plan, ask.product ?? null, model.id, report.id, ask.amount ?? null, ask.term ?? null, ask.daily ?? null, ask.rent ?? null, ask.days ?? null, ask.months ?? null],
    )
    await sql(`insert into consents (application_id, consent_text, given_via) values ($1, $2, 'driver_app')`, [app.id, `Grab can show ${ask.to} how much I earn${plan === 'loan' ? ' and the photos of my papers' : ''}.`])
    // Sending it is what tells the partner: a database trigger writes the event
    await sql(`update applications set status = $2::application_status where id = $1`, [app.id, plan === 'loan' ? 'sent_to_bank' : 'sent_to_maker'])
  })
  return driverView(account)
}

/** The driver changed their mind: before an answer, or for a loan until they sign at the bank. */
export async function cancel(account, { id }) {
  const [row] = await q(
    `update applications a set status = 'cancelled', driver_cancelled = true,
        decision_note = case when a.status in ('sent_to_bank', 'bank_review', 'sent_to_maker') then a.decision_note else 'The driver cancelled before signing.' end
       from drivers d, hosting.driver_profiles p
      where a.id::text = $1 and d.id = a.driver_id and p.account_id = $2 and d.grab_driver_id = p.grab_driver_id and not a.is_test
        and (a.status in ('sent_to_bank', 'bank_review', 'sent_to_maker')
          or (a.plan = 'loan' and a.signed_on is null and a.status in ('approved', 'ordered', 'preparing', 'ready'))) returning a.id`,
    [String(id), account.id],
  )
  if (!row) throw new Problem('You cannot cancel this request any more.')
  return driverView(account)
}
