/**
 * The documents Grab issues for a driver, as the bank sees them on an application.
 * Today that is the Grab earnings report (GET /v1/applications/{id}/income-report),
 * shared only after the driver agreed in the app.
 */
import type { ApiApplication, IncomeReport } from '../api'
import { dayTime, usd, usd2 } from '../data'
import { Icon, PracticeTag } from '../ui'

type Props = { a: ApiApplication; report: IncomeReport | null; showEarnings: boolean }
/** The full report, or the list's own numbers while it loads (they may leave out earnings). */
type Report = Omit<IncomeReport, 'avg_monthly_earnings_usd'> & { avg_monthly_earnings_usd?: number | null }

/** A short reference the bank can quote back to Grab, e.g. GER-3F2A91C0. */
const refOf = (id: string) => 'GER-' + id.replace(/-/g, '').slice(0, 8).toUpperCase()

const fullDay = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

const monthName = (m: string) => new Date(m + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short' })

/** What the driver would pay each day, and how much of the average month that is (30 days). */
function paymentOf(a: ApiApplication, r: Report) {
  const perDay = a.loan ? a.loan.daily_payment_usd : a.rent?.per_day_usd
  const earns = r.avg_monthly_earnings_usd
  if (!perDay || !earns) return null
  return {
    label: a.loan ? 'Loan payment' : 'Rent',
    to: a.loan?.bank_name ?? a.ev_model.maker_name,
    perDay,
    perMonth: perDay * 30,
    share: Math.round(((perDay * 30) / earns) * 100),
    earns,
  }
}

/** What the driver earned each month, oldest first. */
export function EarningsBars({ months }: { months: { month: string; earnings_usd: number }[] }) {
  const top = Math.max(...months.map((m) => m.earnings_usd), 1)
  return (
    <figure className="gd-months">
      <figcaption>
        <b>{months.length === 1 ? 'Earnings last month' : `Earnings, last ${months.length} months`}</b>
      </figcaption>
      <ol>
        {months.map((m) => (
          <li key={m.month}>
            <span>{usd(m.earnings_usd)}</span>
            <i style={{ height: Math.round((m.earnings_usd / top) * 72) }} aria-hidden />
            <small>{monthName(m.month)}</small>
          </li>
        ))}
      </ol>
    </figure>
  )
}

export function GrabDocs({ a, report, showEarnings }: Props) {
  const r: Report = report ?? { ...a.income_report, id: '', source: 'mock', period_end: null, created_at: a.created_at, consent: null }
  const issued = r.created_at ?? a.created_at
  const verified = !r.practice && r.source === 'grab_api'
  const months = (showEarnings && r.monthly_earnings) || []
  const pay = showEarnings ? paymentOf(a, r) : null

  return (
    <div className="gd-list">
      <div className="gd-doc">
        <span className="gd-icon" aria-hidden>
          <Icon name="file" size={22} />
        </span>
        <div className="gd-body">
          <b className="pe-title">Grab earnings report {r.practice && <PracticeTag />}</b>
          <small>
            {r.id ? refOf(r.id) + ' · ' : ''}Issued by Grab {dayTime(issued)}
            {r.period_end && ` · period to ${fullDay(r.period_end)}`}
          </small>
          {verified && <span className="gd-tag ok">Checked by Grab staff</span>}
        </div>
        <button type="button" className="gp-btn small outline" onClick={() => openRecord(a, r, showEarnings)}>
          Open
        </button>
      </div>
      {months.length > 0 && <EarningsBars months={months} />}
      {pay && (
        <div className="gd-pay">
          <div>
            <b>
              {pay.label} is {pay.share}% of earnings
            </b>
            <small>
              About {usd(pay.perMonth)} a month, the driver earns {usd(pay.earns)}
            </small>
          </div>
          <div>
            <b>{usd2(pay.perDay)} a day once the driver has the EV</b>
            <small>Paid to {pay.to}</small>
          </div>
        </div>
      )}
      {r.consent ? (
        <p className="gd-consent">
          <Icon name="check" size={15} /> The driver said yes on {dayTime(r.consent.given_at)}: “{r.consent.text}”
        </p>
      ) : (
        report && <p className="gd-consent warn">The driver has not said yes to sharing this.</p>
      )}
    </div>
  )
}

const esc = (s: unknown) => String(s ?? '–').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Opens the record as a page the bank can print or save as PDF. */
function openRecord(a: ApiApplication, r: Report, showEarnings: boolean) {
  const rows: [string, unknown][] = [
    ['Driver', a.driver.full_name],
    ['Phone', a.driver.phone],
    ['Province', a.driver.province],
    ['Months driving with Grab', r.months_on_grab],
    ['Trips a month', r.trips_per_month],
    ['Rating', r.rating == null ? null : r.rating.toFixed(1) + ' / 5'],
  ]
  if (showEarnings) rows.push(['Earns a month', r.avg_monthly_earnings_usd == null ? null : usd(r.avg_monthly_earnings_usd)])
  if (r.period_end) rows.push(['Up to', fullDay(r.period_end)])

  const months = (showEarnings && r.monthly_earnings) || []
  const top = Math.max(...months.map((m) => m.earnings_usd), 1)
  const pay = showEarnings ? paymentOf(a, r) : null

  const w = window.open('', '_blank')
  if (!w) return
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${refOf(r.id || a.id)} Grab earnings report</title>
<style>
  body { font: 15px/1.5 system-ui, sans-serif; color: #1c1c1c; max-width: 640px; margin: 40px auto; padding: 0 24px; }
  header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #00b14f; padding-bottom: 12px; }
  header b { font-size: 22px; color: #00b14f; }
  h1 { font-size: 20px; margin: 24px 0 4px; }
  .muted { color: #666; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin: 20px 0; }
  td { padding: 9px 0; border-bottom: 1px solid #eee; }
  td:last-child { text-align: right; font-weight: 600; }
  .box { background: #f2fbf6; border-radius: 10px; padding: 12px 14px; font-size: 13px; }
  .practice { padding: 3px 10px; border-radius: 99px; background: #fff3d6; color: #8a5a00; font-size: 13px; vertical-align: middle; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .box.warn { background: #fff3d6; color: #6b4600; margin: 8px 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  h2 { font-size: 15px; margin: 24px 0 8px; }
  .bars { display: flex; gap: 14px; align-items: flex-end; border-bottom: 1px solid #ccc; }
  .bars div { flex: 1; text-align: center; font-size: 13px; font-weight: 600; }
  .bars i { display: block; max-width: 40px; margin: 4px auto 0; background: #008f45; border-radius: 4px 4px 0 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .names { display: flex; gap: 14px; color: #666; font-size: 13px; }
  .names span { flex: 1; text-align: center; }
  button { margin-top: 24px; padding: 10px 18px; border: 0; border-radius: 8px; background: #00b14f; color: #fff; font-weight: 600; cursor: pointer; }
  @media print { button { display: none; } }
</style></head><body>
<header><b>Grab</b><span class="muted">Ref ${esc(refOf(r.id || a.id))}</span></header>
<h1>Driver earnings report${r.practice ? ' <span class="practice">Practice data</span>' : ''}</h1>
${r.practice ? '<div class="box warn">These numbers are made up for practice. They are not from the driver’s real work with Grab.</div>' : ''}
<div class="muted">Issued by Grab on ${esc(fullDay(r.created_at ?? a.created_at))} for ${esc(a.loan?.bank_name ?? a.ev_model.maker_name)}</div>
<table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
${months.length ? `<h2>Earnings by month</h2><div class="bars">${months.map((m) => `<div>${esc(usd(m.earnings_usd))}<i style="height:${Math.round((m.earnings_usd / top) * 90)}px"></i></div>`).join('')}</div><div class="names">${months.map((m) => `<span>${esc(monthName(m.month))}</span>`).join('')}</div>` : ''}
${pay ? `<h2>Repayment</h2><table><tr><td>${esc(pay.label)}</td><td>${esc(usd2(pay.perDay))} a day, about ${esc(usd(pay.perMonth))} a month</td></tr><tr><td>Part of earnings</td><td>${esc(pay.share)}%</td></tr><tr><td>Paid to</td><td>${esc(pay.to)}, after the handover</td></tr></table>` : ''}
${r.consent ? `<div class="box">The driver said yes in the Grab app on ${esc(fullDay(r.consent.given_at))}:<br>“${esc(r.consent.text)}”</div>` : ''}
<button onclick="print()">Print or save as PDF</button>
</body></html>`)
  w.document.close()
}
