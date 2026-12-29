// What drivers paid after the handover. Only the company that received the money enters it:
// the bank for a loan, the EV maker for rent and rent to buy. No money moves through this server.
import { Problem, q, transaction } from './db.mjs'

const cents = (n) => Math.round(n * 100) / 100
const DATE = /^\d{4}-\d{2}-\d{2}$/

/** For each application that was handed over: what is due, paid and left, and the payments, newest first. */
export async function repaymentsOf(ids, sql = q) {
  const rows = await sql(
    `select a.id, a.plan, coalesce(a.daily_payment_usd, a.rent_per_day_usd)::float8 as daily, a.term_months, a.rtb_months, h.handover_date::text as handover_date, a.ended_on::text as ended_on,
       (now() at time zone 'Asia/Phnom_Penh')::date::text as today,
       least((now() at time zone 'Asia/Phnom_Penh')::date, a.ended_on) - h.handover_date - case when a.plan = 'loan' then 0 else m.trial_days end as days,
       (select json_agg(json_build_object('id', p.id, 'date', p.paid_on, 'amount', p.amount_usd::float8, 'reference', p.reference) order by p.paid_on desc, p.id desc)
          from payments p where p.application_id = a.id and p.removed_at is null) as payments
     from applications a join handovers h on h.application_id = a.id join ev_models m on m.id = a.ev_model_id
     where a.id = any($1) and a.status = 'handed_over' and not a.is_test`,
    [ids],
  )
  return new Map(
    rows.map((r) => {
      const payments = r.payments ?? []
      const paid = cents(payments.reduce((sum, p) => sum + p.amount, 0))
      const months = r.plan === 'loan' ? r.term_months : r.rtb_months
      const full = months ? cents(r.daily * months * 30) : null // rent goes on until the driver gives the EV back
      // The first payment is due the day after the handover, or after the free trial
      const due = cents(Math.min(r.daily * Math.max(0, r.days), full ?? Infinity))
      const total = r.ended_on ? due : full // once the EV is back, only the days the driver had it count
      return [r.id, { daily: r.daily, total, paid, left: total === null ? null : cents(Math.max(0, total - paid)), behind: cents(Math.max(0, due - paid)), from: r.handover_date, today: r.today, payments }]
    }),
  )
}

/** Locks one application of this partner, if this partner is the one the driver pays. */
async function lockOwn(sql, me, id) {
  const [a] = await sql(
    `select a.id from applications a join ev_models m on m.id = a.ev_model_id left join loan_products l on l.id = a.loan_product_id
       join partners p on p.id = case when a.plan = 'loan' then l.bank_id else m.maker_id end
     where a.id::text = $1 and p.licence_no = 'PORTAL-' || $2 and a.status = 'handed_over' and not a.is_test for update of a`,
    [String(id), me.partner_id],
  )
  if (!a) throw new Problem('You cannot add a payment here.')
  return (await repaymentsOf([a.id], sql)).get(a.id)
}

export const addPayment = (me, { id, amount, date, reference }) =>
  transaction(async (sql) => {
    const r = await lockOwn(sql, me, id)
    const usd = cents(Number(amount))
    if (!(usd > 0)) throw new Problem('Enter the amount in USD.')
    if (r.left !== null && usd > r.left) throw new Problem(`Only $${r.left.toFixed(2)} is left to pay.`)
    if (usd > 100_000) throw new Problem('This amount is too high.')
    if (!DATE.test(date) || Number.isNaN(Date.parse(date)) || date < r.from || date > r.today) throw new Problem('Choose a date after the driver got the EV, up to today.')
    const ref = String(reference ?? '').trim()
    if (ref.length > 80) throw new Problem('Use at most 80 characters for the receipt number.')
    await sql(`insert into payments (application_id, paid_on, amount_usd, source, reference, recorded_by) values ($1, $2, $3, 'partner', $4, $5)`, [id, date, usd, ref || null, me.login])
  })

/** Takes back a payment that was entered by mistake. The row stays, with who removed it. */
export const removePayment = (me, { id, paymentId }) =>
  transaction(async (sql) => {
    await lockOwn(sql, me, id)
    const [row] = await sql(`update payments set removed_at = now(), removed_by = $3 where id::text = $1 and application_id = $2 and removed_at is null returning id`, [String(paymentId), id, me.login])
    if (!row) throw new Problem('This payment is already removed.')
  })
