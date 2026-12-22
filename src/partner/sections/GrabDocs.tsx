/**
 * The documents Grab issues for a driver, as the bank sees them on an application.
 * Today that is the Grab earnings record (GET /v1/applications/{id}/income-report),
 * shared only after the driver agreed in the app.
 */
import type { ApiApplication, IncomeReport } from '../api'
import { dayTime, usd } from '../data'
import { Icon } from '../ui'

type Props = { a: ApiApplication; report: IncomeReport | null; showEarnings: boolean }
/** The full report, or the list's own numbers while it loads (they may leave out earnings). */
type Report = Omit<IncomeReport, 'avg_monthly_earnings_usd'> & { avg_monthly_earnings_usd?: number | null }

/** A short reference the bank can quote back to Grab, e.g. GER-3F2A91C0. */
const refOf = (id: string) => 'GER-' + id.replace(/-/g, '').slice(0, 8).toUpperCase()

const fullDay = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

export function GrabDocs({ a, report, showEarnings }: Props) {
  const r: Report = report ?? { ...a.income_report, id: '', source: 'mock', period_end: null, created_at: a.created_at, consent: null }
  const issued = r.created_at ?? a.created_at
  const verified = r.source === 'grab_api'

  return (
    <div className="gd-list">
      <div className="gd-doc">
        <span className="gd-icon" aria-hidden>
          <Icon name="file" size={22} />
        </span>
        <div className="gd-body">
          <b>Grab earnings record</b>
          <small>
            {r.id ? refOf(r.id) + ' · ' : ''}Issued by Grab {dayTime(issued)}
            {r.period_end && ` · period to ${fullDay(r.period_end)}`}
          </small>
          <span className={'gd-tag' + (verified ? ' ok' : '')}>{verified ? 'From Grab’s records' : 'Demo data'}</span>
        </div>
        <button type="button" className="gp-btn small outline" onClick={() => openRecord(a, r, showEarnings)}>
          Open
        </button>
      </div>
      {r.consent ? (
        <p className="gd-consent">
          <Icon name="check" size={15} /> The driver agreed in the Grab app on {dayTime(r.consent.given_at)}: “{r.consent.text}”
        </p>
      ) : (
        report && <p className="gd-consent warn">No driver consent on file for this report.</p>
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
  if (showEarnings) rows.push(['Average monthly earnings', r.avg_monthly_earnings_usd == null ? null : usd(r.avg_monthly_earnings_usd)])
  if (r.period_end) rows.push(['Period ends', fullDay(r.period_end)])

  const w = window.open('', '_blank')
  if (!w) return
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${refOf(r.id || a.id)} Grab earnings record</title>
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
  .demo { background: #fff6e0; }
  button { margin-top: 24px; padding: 10px 18px; border: 0; border-radius: 8px; background: #00b14f; color: #fff; font-weight: 600; cursor: pointer; }
  @media print { button { display: none; } }
</style></head><body>
<header><b>Grab</b><span class="muted">Ref ${esc(refOf(r.id || a.id))}</span></header>
<h1>Driver earnings record</h1>
<div class="muted">Issued by Grab on ${esc(fullDay(r.created_at ?? a.created_at))} for ${esc(a.loan?.bank_name ?? a.ev_model.maker_name)}</div>
<table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
${r.consent ? `<div class="box">Shared with the driver’s permission, given in the Grab app on ${esc(fullDay(r.consent.given_at))}:<br>“${esc(r.consent.text)}”</div>` : ''}
${r.source === 'grab_api' ? '' : '<p class="box demo">Demo: these numbers are sample data, not taken from Grab’s systems.</p>'}
<button onclick="print()">Print or save as PDF</button>
</body></html>`)
  w.document.close()
}
