/**
 * Applications, as partner-api/API.md describes them.
 *   bank  → list, income report, start review, approve or reject
 *   maker → list, approve or reject a rental, progress, handover
 * An application that is only in the portal's own data (no API running) changes there instead.
 */
import { useState } from 'react'
import type { FormEvent } from 'react'
import { logEvent, usePortal } from '../store'
import { LOAN_RATES, day, dayTime, usd, usd2 } from '../data'
import type { Driver, Stage } from '../data'
import { API_STATUSES, API_STATUS_LABEL, VEHICLE_LABEL, asApplication } from '../api'
import type { ApiApplication, ApiStatus, IncomeReport, List, LoanProduct } from '../api'
import { useApi, useSend } from '../useApi'
import { Drawer, Empty, PageHead, Panel, SampleButton, Stat, Timeline } from '../ui'
import { ErrorLine, Facts, NeedsApi, Pill } from './ApiUi'
import { GrabDocs } from './GrabDocs'
import type { FactRow } from './ApiUi'
import { ApplicationsSkeleton, BoardSkeleton, Bone, PortfolioSkeleton } from './Skeleton'

type Row = { d: Driver; a: ApiApplication }
const REJECT_NOTES = ['Repayment is too high for the driver’s earnings', 'Not enough months on Grab', 'Existing loan with another lender', 'Could not verify identity']
/** After the bank's yes: the part of a loan an EV maker sees. */
const APPROVED: ApiStatus[] = ['approved', 'ordered', 'preparing', 'ready', 'handed_over']
const localDate = (plus = 0) => {
  const d = new Date(Date.now() + plus * 864e5)
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}
const sum = (rows: Row[]) => rows.reduce((s, r) => s + (r.a.loan?.amount_usd ?? 0), 0)

/** This partner's applications, newest change first. */
function useApplications(): Row[] {
  const { db, me } = usePortal()
  const makes = new Set(db.models.filter((m) => m.maker === me!.id).map((m) => m.id))
  return db.drivers
    .filter((d) => d.stage !== 'lead')
    .map((d) => ({ d, a: asApplication(d, db) }))
    .filter(({ d, a }) => (me!.type === 'bank' ? d.bankId === me!.id && !!a.loan : makes.has(d.modelId) && (a.plan === 'rent' || APPROVED.includes(a.status))))
    .sort((x, y) => y.a.updated_at.localeCompare(x.a.updated_at))
}

/* ---------------- the four changes a partner can make ---------------- */
type Decision = { decision: 'approved' | 'rejected'; offered_rate_pct?: number; payout_date?: string; note?: string }
function useChanges() {
  const { api, me, mutate, toast } = usePortal()
  const inPortal = (d: Driver, status: ApiStatus, stage: Stage, text: string, more?: (x: Driver) => void) =>
    mutate((db) => {
      const x = db.drivers.find((y) => y.id === d.id)!
      x.status = status
      x.stage = stage
      more?.(x)
      logEvent(x, me!.name, text)
    })
  const change = async (d: Driver, path: string, body: object | undefined, said: string, local: () => void) => {
    if (d.apiId) await api.call('POST', `/v1/applications/${d.apiId}/${path}`, body)
    else local()
    toast(said)
  }
  return {
    review: (d: Driver) => change(d, 'review', undefined, `Review of ${d.name} started`, () => inPortal(d, 'bank_review', 'bank_review', 'Started the review')),
    decide: (d: Driver, body: Decision) => {
      const yes = body.decision === 'approved'
      const rent = d.plan === 'rent'
      const text = yes ? (rent ? 'Accepted the rental' : `Approved at ${body.offered_rate_pct}% a year`) : 'Declined' + (body.note ? ': ' + body.note : '')
      return change(d, 'decision', body, `${d.name} ${yes ? 'approved' : 'rejected'}`, () =>
        inPortal(d, yes ? (rent ? 'ordered' : 'approved') : 'rejected', yes ? 'ordered' : 'declined', text, (x) => {
          if (x.loan) x.loan = { ...x.loan, rate: body.offered_rate_pct, payoutDate: body.payout_date, reason: body.note, decidedAt: new Date().toISOString() }
        }),
      )
    },
    progress: (d: Driver, step: 'ordered' | 'preparing' | 'ready') =>
      change(d, 'progress', { step }, `${d.name}: ${API_STATUS_LABEL[step].toLowerCase()}`, () =>
        inPortal(d, step, step === 'preparing' ? 'prep' : step, { ordered: 'Vehicle ordered', preparing: 'Vehicle in preparation', ready: 'Ready for pickup' }[step]),
      ),
    handover: (d: Driver, body: { handover_date: string; plate_number?: string }) =>
      change(d, 'handover', body, `Handed over to ${d.name}. Their app is now in EV mode.`, () =>
        inPortal(d, 'handed_over', 'active', 'Handed over. EV driver app switched on', (x) => {
          x.handover = { date: body.handover_date, plate: body.plate_number }
        }),
      ),
  }
}

/* ---------------- one application: every field the API returns ---------------- */
export function ApplicationFacts({ a, d }: Row) {
  const { me } = usePortal()
  // The API gives a loan's income report to the bank only. Grab has no partner key, so it shows the list's own numbers.
  const mayRead = me!.type !== 'oem' || a.plan === 'rent'
  const { data: full, error, loading } = useApi<IncomeReport>(d.apiId && mayRead && me!.type !== 'admin' ? `/v1/applications/${d.apiId}/income-report` : null)
  const r = full ?? a.income_report
  const earn = r.avg_monthly_earnings_usd
  const report: FactRow[] = [
    ['Months on Grab', r.months_on_grab],
    ['Trips a month', r.trips_per_month],
    ['Rating', r.rating?.toFixed(1)],
  ]
  if (mayRead) report.push(['Average monthly earnings', earn == null ? '–' : usd(earn)])
  if (loading) report.push(['Period ends', <Bone key="p" w={64} />])
  else if (full?.period_end) report.push(['Period ends', day(full.period_end)])
  const ev: FactRow[] = [
    ['Model', a.ev_model.model_name],
    ['Type', VEHICLE_LABEL[a.ev_model.vehicle_type]],
    ['Price', usd(a.ev_model.price_usd)],
    ['EV maker', a.ev_model.maker_name],
  ]
  if (a.handover) ev.push(['Handover date', day(a.handover.handover_date)], ['Plate number', a.handover.plate_number])
  return (
    <div className="ax-stack">
      <h3 className="gp-dh">Driver</h3>
      <Facts
        rows={[
          ['Phone', a.driver.phone],
          ['Vehicle type', VEHICLE_LABEL[a.driver.vehicle_type]],
          ['Province', a.driver.province],
        ]}
      />
      <h3 className="gp-dh">Grab income report</h3>
      <Facts rows={report} />
      {!mayRead && <p className="gp-fine">For a loan, only the bank sees the driver's earnings.</p>}
      <ErrorLine>{error}</ErrorLine>
      {mayRead && (
        <>
          <h3 className="gp-dh">Documents from Grab</h3>
          <GrabDocs a={a} report={full ?? null} showEarnings={mayRead} />
        </>
      )}
      {a.loan && (
        <>
          <h3 className="gp-dh">Loan</h3>
          <Facts
            rows={[
              ['Product', a.loan.product_name],
              ['Bank', a.loan.bank_name],
              ['Amount', usd(a.loan.amount_usd)],
              ['Term', a.loan.term_months + ' months'],
              ['Daily payment', a.loan.daily_payment_usd == null ? '–' : usd2(a.loan.daily_payment_usd)],
              ['Offered rate', a.loan.offered_rate_pct == null ? '–' : a.loan.offered_rate_pct + '% a year'],
              ['Payout date', a.loan.payout_date ? day(a.loan.payout_date) : '–'],
            ]}
          />
        </>
      )}
      {a.rent && (
        <>
          <h3 className="gp-dh">Rental</h3>
          <Facts
            rows={[
              ['Rent', a.rent.per_day_usd == null ? '–' : usd2(a.rent.per_day_usd) + ' a day'],
              ['Length', a.rent.days == null ? '–' : a.rent.days + ' days'],
            ]}
          />
        </>
      )}
      <h3 className="gp-dh">EV</h3>
      <Facts rows={ev} />
      {a.decision_note && <p className="gp-note">Decision note: {a.decision_note}</p>}
      <h3 className="gp-dh">History</h3>
      <Timeline events={d.events} />
      <p className="gp-fine ax-id">
        Application {a.id}. Created {dayTime(a.created_at)}
        {a.sent_at && `, sent ${dayTime(a.sent_at)}`}
        {a.decided_at && `, decided ${dayTime(a.decided_at)}`}.
      </p>
    </div>
  )
}

/* ---------------- what the partner can do now ---------------- */
function DecideForm({ row: { d, a }, onDone }: { row: Row; onDone?: () => void }) {
  const { api } = usePortal()
  const { review, decide } = useChanges()
  const { busy, error, setError, send } = useSend()
  const loan = a.plan === 'loan'
  const products = useApi<List<LoanProduct>>(loan && d.apiId ? '/v1/loan-products' : null)
  const product = products.data?.data.find((p) => p.id === a.loan?.product_id)
  const min = product?.rate_min_pct ?? LOAN_RATES.min
  const max = product?.rate_max_pct ?? LOAN_RATES.max
  const [rejecting, setRejecting] = useState(false)
  const [rate, setRate] = useState<string | null>(null) // null = not typed yet: the middle of the product's range
  const [date, setDate] = useState(localDate(3))
  const [note, setNote] = useState('')
  const [why, setWhy] = useState(REJECT_NOTES[0])
  const shownRate = rate ?? String(Math.round((min + max) * 5) / 10)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const n = Number(shownRate)
    const terms = loan && !rejecting
    if (terms && !(shownRate.trim() && n >= min && n <= max)) return setError(`The offered rate must be within the product range, ${min} to ${max}%.`)
    if (terms && !date) return setError('An approval needs a payout date.')
    const text = rejecting ? why : note.trim()
    const body: Decision = { decision: rejecting ? 'rejected' : 'approved', ...(terms && { offered_rate_pct: n, payout_date: date }), ...(text && { note: text }) }
    if (await send(() => decide(d, body))) onDone?.()
  }

  return (
    <form className="ax-act" onSubmit={submit} noValidate>
      <h3>Your decision</h3>
      {rejecting ? (
        <label className="gp-field">
          <span>Decision note</span>
          <select value={why} onChange={(e) => setWhy(e.target.value)}>
            {REJECT_NOTES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      ) : (
        <>
          {loan && (
            <div className="gp-two">
              <label className="gp-field">
                <span>Offered rate, % a year</span>
                <input type="number" min={min} max={max} step={0.1} value={shownRate} onChange={(e) => setRate(e.target.value)} />
                <small>
                  {min} to {max}% for this product
                </small>
              </label>
              <label className="gp-field">
                <span>Payout date</span>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
            </div>
          )}
          <label className="gp-field">
            <span>Decision note (optional)</span>
            <input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
          </label>
        </>
      )}
      <ErrorLine>{error}</ErrorLine>
      <div className="px-actions">
        {rejecting ? (
          <button type="button" className="gp-btn outline" onClick={() => setRejecting(false)}>
            Back
          </button>
        ) : (
          <>
            <button type="button" className="gp-btn outline" onClick={() => setRejecting(true)}>
              Reject
            </button>
            {a.status === 'sent_to_bank' && (
              <button type="button" className="gp-btn outline" disabled={busy || api.busy} onClick={() => send(() => review(d))}>
                Start review
              </button>
            )}
          </>
        )}
        <button className="gp-btn" disabled={busy || api.busy}>
          {rejecting ? 'Reject application' : 'Approve'}
        </button>
      </div>
    </form>
  )
}

const NEXT: Partial<Record<ApiStatus, { step: 'ordered' | 'preparing' | 'ready'; label: string }>> = {
  approved: { step: 'ordered', label: 'Mark ordered' },
  ordered: { step: 'preparing', label: 'Start preparing' },
  preparing: { step: 'ready', label: 'Mark ready' },
}

function HandoverForm({ d, onDone }: { d: Driver; onDone: () => void }) {
  const { handover } = useChanges()
  const { busy, error, setError, send } = useSend()
  const [date, setDate] = useState(localDate())
  const [plate, setPlate] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!date) return setError('Enter the handover date.')
    if (await send(() => handover(d, { handover_date: date, ...(plate.trim() && { plate_number: plate.trim() }) }))) onDone()
  }
  return (
    <form className="ax-act" onSubmit={submit} noValidate>
      <h3>Record the handover</h3>
      <div className="gp-two">
        <label className="gp-field">
          <span>Handover date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="gp-field">
          <span>Plate number (optional)</span>
          <input value={plate} maxLength={20} onChange={(e) => setPlate(e.target.value.toUpperCase())} />
        </label>
      </div>
      {!plate && <SampleButton onClick={() => setPlate('2AB-1234')}>Fill sample plate</SampleButton>}
      <ErrorLine>{error}</ErrorLine>
      <div className="px-actions">
        <button className="gp-btn" disabled={busy}>
          Record handover
        </button>
      </div>
    </form>
  )
}

/* ---------------- bank ---------------- */
export function BankDashboard() {
  const rows = useApplications()
  const [status, setStatus] = useState<ApiStatus | ''>('')
  const [pick, setPick] = useState(() => new URLSearchParams(location.search).get('open'))
  const at = (...s: ApiStatus[]) => rows.filter((r) => s.includes(r.a.status))
  const waiting = at('sent_to_bank', 'bank_review')
  const approved = at(...APPROVED)
  const list = status ? at(status) : [...waiting, ...rows.filter((r) => !waiting.includes(r))]
  const sel = rows.find((r) => r.d.id === pick) ?? list[0]
  return (
    <>
      <PageHead title="Applications" sub="Grab drivers who asked for your loan and agreed to share their income report." />
      <NeedsApi sample skeleton={<ApplicationsSkeleton />}>
      <div className="gp-stats">
        <Stat label="Sent to you" value={at('sent_to_bank').length} note="review not started" />
        <Stat label="In review" value={at('bank_review').length} note="waiting for your decision" />
        <Stat label="Approved" value={approved.length} note={`${usd(sum(approved))} in loans`} />
        <Stat label="EVs handed over" value={at('handed_over').length} note="driver has the EV" />
      </div>
      <div className="gp-filterbar">
        <div className="gp-chips" role="group" aria-label="Filter by status">
          {(['', ...API_STATUSES.filter((s) => s !== 'sent_to_maker')] as const).map((s) => (
            <button key={s} aria-pressed={status === s} onClick={() => (setStatus(s), setPick(null))}>
              {s ? API_STATUS_LABEL[s] : 'All'} <span>{s ? at(s).length : rows.length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="px-cols">
        <section className="px-wide ax-list">
          {list.length ? (
            <div className="px-scroll">
              <table className="px-table">
                <thead>
                  <tr>
                    <th scope="col">Driver</th>
                    <th scope="col">EV model</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Daily payment</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map(({ d, a }) => (
                    <tr key={a.id} className={d.id === sel?.d.id ? 'on' : ''} tabIndex={0} aria-selected={d.id === sel?.d.id} onClick={() => setPick(d.id)} onKeyDown={(e) => e.key === 'Enter' && setPick(d.id)}>
                      <th scope="row">{a.driver.full_name}</th>
                      <td>
                        {a.ev_model.model_name}
                        <small>{a.ev_model.maker_name}</small>
                      </td>
                      <td>
                        {usd(a.loan!.amount_usd)}
                        <small>{a.loan!.term_months} months</small>
                      </td>
                      <td>{a.loan!.daily_payment_usd == null ? '–' : usd2(a.loan!.daily_payment_usd)}</td>
                      <td>
                        <Pill s={a.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Panel>
              <Empty title={status ? 'No applications with this status' : 'No applications yet'}>They arrive when a Grab driver applies for your loan product.</Empty>
            </Panel>
          )}
        </section>
        {sel && (
          <section className="px-card px-narrow ax-detail" key={sel.a.id}>
            <div className="ax-title">
              <h2 className="px-h2">{sel.a.driver.full_name}</h2>
              <Pill s={sel.a.status} />
            </div>
            {waiting.includes(sel) && <DecideForm row={sel} onDone={() => setPick(sel.d.id)} />}
            <ApplicationFacts {...sel} />
          </section>
        )}
      </div>
      </NeedsApi>
    </>
  )
}

/* ---------------- EV maker ---------------- */
const LANES: ApiStatus[] = ['sent_to_maker', 'approved', 'ordered', 'preparing', 'ready', 'handed_over', 'rejected', 'cancelled']
const PLANS = [
  ['', 'All'],
  ['loan', 'Loans'],
  ['rent', 'Rentals'],
] as const

export function MakerDashboard() {
  const { api } = usePortal()
  const all = useApplications()
  const { progress } = useChanges()
  const { busy, error, send } = useSend()
  const [plan, setPlan] = useState<'' | 'loan' | 'rent'>('')
  const [openId, setOpenId] = useState(() => new URLSearchParams(location.search).get('open'))
  const rows = all.filter((r) => !plan || r.a.plan === plan)
  const at = (...s: ApiStatus[]) => all.filter((r) => s.includes(r.a.status)).length
  const open = all.find((r) => r.d.id === openId)
  const next = open && NEXT[open.a.status]
  const close = () => setOpenId(null)
  return (
    <>
      <PageHead title="Applications" sub="Rentals of your EVs, and loans a bank has approved." />
      <NeedsApi sample skeleton={<BoardSkeleton />}>
      <div className="gp-stats">
        <Stat label="Rentals to decide" value={at('sent_to_maker')} note="approve or reject" />
        <Stat label="Approved" value={at('approved')} note="order the EV next" />
        <Stat label="Getting ready" value={at('ordered', 'preparing', 'ready')} note="ordered, preparing or ready" />
        <Stat label="EVs handed over" value={at('handed_over')} note="driver has the EV" />
      </div>
      <div className="gp-filterbar">
        <div className="gp-chips" role="group" aria-label="Filter by plan">
          {PLANS.map(([id, label]) => (
            <button key={id} aria-pressed={plan === id} onClick={() => setPlan(id)}>
              {label} <span>{all.filter((r) => !id || r.a.plan === id).length}</span>
            </button>
          ))}
        </div>
      </div>
      {!open && <ErrorLine>{error}</ErrorLine>}
      <div className="ax-board" tabIndex={0} role="region" aria-label="Applications by status">
        {LANES.map((s) => {
          const list = rows.filter((r) => r.a.status === s)
          if (!list.length && (s === 'rejected' || s === 'cancelled')) return null
          const n = NEXT[s]
          return (
            <section key={s} className="px-lane" aria-label={API_STATUS_LABEL[s]}>
              <h2>
                {API_STATUS_LABEL[s]} <span>{list.length}</span>
              </h2>
              {list.map(({ d, a }) => (
                <div key={a.id} className="px-lead">
                  <button type="button" className="ax-open" onClick={() => setOpenId(d.id)}>
                    <b>{a.driver.full_name}</b>
                    <span className="px-lead-sub">{a.ev_model.model_name}</span>
                    <span className="px-lead-sub">{a.plan === 'rent' ? 'Rental' : `Loan, ${a.loan?.bank_name}`}</span>
                    {a.handover && (
                      <span className="px-lead-sub">
                        {day(a.handover.handover_date)}
                        {a.handover.plate_number && `, ${a.handover.plate_number}`}
                      </span>
                    )}
                  </button>
                  {n && (
                    <button type="button" className="gp-btn small outline ob-card-btn" disabled={busy || api.busy} onClick={() => send(() => progress(d, n.step))}>
                      {n.label}
                    </button>
                  )}
                  {(s === 'sent_to_maker' || s === 'ready') && (
                    <button type="button" className="gp-btn small ob-card-btn" onClick={() => setOpenId(d.id)}>
                      {s === 'ready' ? 'Record handover' : 'Decide'}
                    </button>
                  )}
                </div>
              ))}
              {!list.length && <p className="px-muted">None</p>}
            </section>
          )
        })}
      </div>
      {open && (
        <Drawer title={open.a.driver.full_name} sub={`${open.a.plan === 'rent' ? 'Rental' : 'Loan'}, ${open.a.ev_model.model_name}`} onClose={close}>
          <div className="ax-stack">
            <div>
              <Pill s={open.a.status} />
            </div>
            {open.a.status === 'sent_to_maker' && <DecideForm row={open} onDone={close} />}
            {open.a.status === 'ready' && <HandoverForm d={open.d} onDone={close} />}
            {next && (
              <div className="ax-act">
                <h3>Next step</h3>
                <ErrorLine>{error}</ErrorLine>
                <div className="px-actions">
                  <button className="gp-btn" disabled={busy || api.busy} onClick={() => send(() => progress(open.d, next.step))}>
                    {next.label}
                  </button>
                </div>
              </div>
            )}
            <ApplicationFacts {...open} />
          </div>
        </Drawer>
      )}
      </NeedsApi>
    </>
  )
}

/* ---------------- loan portfolio: the approved applications ---------------- */
export function BankPortfolio() {
  const rows = useApplications().filter((r) => APPROVED.includes(r.a.status))
  const today = localDate()
  const paid = rows.filter((r) => r.a.loan!.payout_date && r.a.loan!.payout_date <= today)
  return (
    <>
      <PageHead title="Loan portfolio" sub="Every loan you approved, and where its EV is." />
      <NeedsApi sample skeleton={<PortfolioSkeleton />}>
      <div className="gp-stats">
        <Stat label="Approved loans" value={rows.length} />
        <Stat label="Total amount" value={usd(sum(rows))} />
        <Stat label="Payout date reached" value={paid.length} note={usd(sum(paid))} />
        <Stat label="EVs handed over" value={rows.filter((r) => r.a.status === 'handed_over').length} />
      </div>
      {rows.length ? (
        <div className="px-scroll">
          <table className="px-table ax-static">
            <thead>
              <tr>
                <th scope="col">Driver</th>
                <th scope="col">Product</th>
                <th scope="col">Amount</th>
                <th scope="col">Offered rate</th>
                <th scope="col">Daily payment</th>
                <th scope="col">Payout date</th>
                <th scope="col">EV</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ a }) => (
                <tr key={a.id}>
                  <th scope="row">{a.driver.full_name}</th>
                  <td>{a.loan!.product_name}</td>
                  <td>
                    {usd(a.loan!.amount_usd)}
                    <small>{a.loan!.term_months} months</small>
                  </td>
                  <td>{a.loan!.offered_rate_pct == null ? '–' : a.loan!.offered_rate_pct + '%'}</td>
                  <td>{a.loan!.daily_payment_usd == null ? '–' : usd2(a.loan!.daily_payment_usd)}</td>
                  <td>{a.loan!.payout_date ? day(a.loan!.payout_date) : '–'}</td>
                  <td>
                    <Pill s={a.status} />
                    <small>{a.ev_model.model_name}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Panel>
          <Empty title="No approved loans yet">Applications you approve appear here.</Empty>
        </Panel>
      )}
      <p className="gp-fine">The partner API does not report repayments, so this page shows none.</p>
      </NeedsApi>
    </>
  )
}
