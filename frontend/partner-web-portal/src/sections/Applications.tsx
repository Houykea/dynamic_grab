/**
 * Applications, as backend/API.md describes them.
 *   bank  → list, income report, start review, approve or reject
 *   maker → list, approve or reject a rental, progress, handover
 */
import { useState } from 'react'
import type { FormEvent } from 'react'
import { usePortal } from '../store'
import { LOAN_RATES, PLAN_LABEL, day, dayTime, usd, usd2 } from '../data'
import type { Driver, Plan } from '../data'
import { API_STATUSES, API_STATUS_LABEL, VEHICLE_LABEL } from '../api'
import type { ApiApplication, ApiStatus, IncomeReport, List, LoanProduct } from '../api'
import { useApi, useSend } from '../useApi'
import { Drawer, Empty, PageHead, Panel, PracticeTag, Stat, Timeline } from '../ui'
import { ErrorLine, Facts, NeedsApi, Pill } from './ApiUi'
import { Paying, Payments } from './Payments'
import { DriverPapers } from './DriverPapers'
import { GrabDocs } from './GrabDocs'
import type { FactRow } from './ApiUi'
import { ApplicationsSkeleton, BoardSkeleton, Bone, PortfolioSkeleton } from './Skeleton'

type Row = { d: Driver; a: ApiApplication }
const REJECT_NOTES = ['Too expensive for what the driver earns', 'Not enough months on Grab', 'Has another loan', 'Could not check the ID']
/** After the bank's yes: the part of a loan an EV maker sees. */
const APPROVED: ApiStatus[] = ['approved', 'ordered', 'preparing', 'ready', 'handed_over']
const localDate = (plus = 0) => {
  const d = new Date(Date.now() + plus * 864e5)
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}
const sum = (rows: Row[]) => rows.reduce((s, r) => s + (r.a.loan?.amount_usd ?? 0), 0)

/** This partner's applications, newest change first. The API decides which ones it gets. */
function useApplications(): Row[] {
  const { db } = usePortal()
  return db.drivers.map((d) => ({ d, a: d.api })).sort((x, y) => y.a.updated_at.localeCompare(x.a.updated_at))
}

/* ---------------- the four changes a partner can make ---------------- */
type Decision = { decision: 'approved' | 'rejected'; offered_rate_pct?: number; payout_date?: string; note?: string }
function useChanges() {
  const { api, toast } = usePortal()
  const change = async (d: Driver, path: string, body: object | undefined, said: string) => {
    await api.call('POST', `/v1/applications/${d.id}/${path}`, body)
    toast(said)
  }
  return {
    review: (d: Driver) => change(d, 'review', undefined, `Started checking ${d.name}`),
    decide: (d: Driver, body: Decision) => change(d, 'decision', body, `${d.name} ${body.decision}`),
    progress: (d: Driver, step: 'ordered' | 'preparing' | 'ready') => change(d, 'progress', { step }, `${d.name}: ${API_STATUS_LABEL[step].toLowerCase()}`),
    handover: (d: Driver, body: { handover_date: string; plate_number?: string }) => change(d, 'handover', body, `EV given to ${d.name}`),
    signed: (d: Driver, signed_on: string) => change(d, 'signed', { signed_on }, `${d.name} signed the loan`),
    cancel: (d: Driver, note: string) => change(d, 'cancel', { note }, `Cancelled ${d.name}'s request`),
    end: (d: Driver, ended_on: string) => change(d, 'end', { ended_on }, `${d.name} returned the EV`),
  }
}

/** A loan with a yes, where the driver has not been to the bank yet. */
const waitsToSign = (a: ApiApplication) => !!a.loan && !a.loan.signed_on && ['approved', 'ordered', 'preparing', 'ready'].includes(a.status)

/** The bank says the driver came and signed: the EV maker may hand over from then on. */
function SignedForm({ d }: { d: Driver }) {
  const { signed } = useChanges()
  const { busy, error, setError, send } = useSend()
  const [date, setDate] = useState(localDate())
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!date) return setError('Choose the date.')
    await send(() => signed(d, date))
  }
  return (
    <form className="ax-act" onSubmit={submit} noValidate>
      <h3>The driver signed the loan</h3>
      <label className="gp-field">
        <span>Date</span>
        <input type="date" max={localDate()} value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <ErrorLine>{error}</ErrorLine>
      <div className="px-actions">
        <button className="gp-btn" disabled={busy}>
          Driver signed
        </button>
      </div>
    </form>
  )
}

/* ---------------- one application: every field the API returns ---------------- */
export function ApplicationFacts({ a, d }: Row) {
  const { me } = usePortal()
  // The API gives a loan's income report to the bank only. Grab has no partner key, so it shows the list's own numbers.
  const mayRead = me!.type !== 'oem' || a.plan !== 'loan'
  const { data: full, error, loading } = useApi<IncomeReport>(mayRead && me!.type !== 'admin' ? `/v1/applications/${d.id}/income-report` : null)
  const r = full ?? a.income_report
  const earn = r.avg_monthly_earnings_usd
  const report: FactRow[] = [
    ['Months on Grab', r.months_on_grab],
    ['Trips a month', r.trips_per_month],
    ['Rating', r.rating?.toFixed(1)],
  ]
  if (mayRead) report.push(['Earns a month', earn == null ? '–' : usd(earn)])
  if (loading) report.push(['Up to', <Bone key="p" w={64} />])
  else if (full?.period_end) report.push(['Up to', day(full.period_end)])
  const ev: FactRow[] = [
    ['Model', a.ev_model.model_name],
    ['Type', VEHICLE_LABEL[a.ev_model.vehicle_type]],
    ['Price', usd(a.ev_model.price_usd)],
    ['EV maker', a.ev_model.maker_name],
  ]
  if (a.handover) ev.push(['Given on', day(a.handover.handover_date)], ['Plate number', a.handover.plate_number])
  if (a.ended_on) ev.push(['Returned on', day(a.ended_on)])
  return (
    <div className="ax-stack">
      {me!.type === 'bank' && waitsToSign(a) && <SignedForm key={a.id} d={d} />}
      {a.repayment && <Payments id={a.id} r={a.repayment} canEnter={me!.type === (a.plan === 'loan' ? 'bank' : 'oem')} />}
      <h3 className="gp-dh">Driver</h3>
      <Facts
        rows={[
          ['Phone', a.driver.phone],
          ['Vehicle type', VEHICLE_LABEL[a.driver.vehicle_type]],
          ['Province', a.driver.province],
        ]}
      />
      <h3 className="gp-dh pe-title">Work with Grab {r.practice && <PracticeTag />}</h3>
      <Facts rows={report} />
      {!mayRead && <p className="gp-fine">Only the bank sees what the driver earns.</p>}
      <ErrorLine>{error}</ErrorLine>
      {mayRead && (
        <>
          <h3 className="gp-dh">Papers from Grab</h3>
          <GrabDocs a={a} report={full ?? null} showEarnings={mayRead} />
        </>
      )}
      <DriverPapers a={a} />
      {a.loan && (
        <>
          <h3 className="gp-dh">Loan</h3>
          <Facts
            rows={[
              ['Loan', a.loan.product_name],
              ['Bank', a.loan.bank_name],
              ['Amount', usd(a.loan.amount_usd)],
              ['Driver chose', a.loan.term_months + ' months'],
              ['Daily payment', a.loan.daily_payment_usd == null ? '–' : usd2(a.loan.daily_payment_usd)],
              ['Interest', a.loan.offered_rate_pct == null ? '–' : a.loan.offered_rate_pct + '% a year'],
              ['Pays the seller on', a.loan.payout_date ? day(a.loan.payout_date) : '–'],
              ['Driver signed on', a.loan.signed_on ? day(a.loan.signed_on) : 'Not yet'],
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
              ['How long', a.rent.days == null ? '–' : a.rent.days + ' days'],
            ]}
          />
        </>
      )}
      <h3 className="gp-dh">EV</h3>
      <Facts rows={ev} />
      {a.decision_note && <p className="gp-note">Note: {a.decision_note}</p>}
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
  const products = useApi<List<LoanProduct>>(loan ? '/v1/loan-products' : null)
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
    if (terms && !(shownRate.trim() && n >= min && n <= max)) return setError(`The interest must be from ${min} to ${max}%.`)
    if (terms && !date) return setError('Choose the date you pay the seller.')
    const text = rejecting ? why : note.trim()
    const body: Decision = { decision: rejecting ? 'rejected' : 'approved', ...(terms && { offered_rate_pct: n, payout_date: date }), ...(text && { note: text }) }
    if (await send(() => decide(d, body))) onDone?.()
  }

  return (
    <form className="ax-act" onSubmit={submit} noValidate>
      <h3>Your answer</h3>
      {rejecting ? (
        <label className="gp-field">
          <span>Why?</span>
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
                <span>Interest (%)</span>
                <input type="number" min={min} max={max} step={0.1} value={shownRate} onChange={(e) => setRate(e.target.value)} />
                <small>
                  {min} to {max}% a year
                </small>
              </label>
              <label className="gp-field">
                <span>You pay the seller on</span>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
            </div>
          )}
          <label className="gp-field">
            <span>Note (optional)</span>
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
                Start checking
              </button>
            )}
          </>
        )}
        <button className="gp-btn" disabled={busy || api.busy}>
          {rejecting ? 'Reject' : 'Approve'}
        </button>
      </div>
    </form>
  )
}

const NEXT: Partial<Record<ApiStatus, { step: 'ordered' | 'preparing' | 'ready'; label: string }>> = {
  approved: { step: 'ordered', label: 'EV ordered' },
  ordered: { step: 'preparing', label: 'Getting it ready' },
  preparing: { step: 'ready', label: 'EV is ready' },
}

function HandoverForm({ d, onDone }: { d: Driver; onDone: () => void }) {
  const { handover } = useChanges()
  const { busy, error, setError, send } = useSend()
  const [date, setDate] = useState(localDate())
  const [plate, setPlate] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!date) return setError('Choose the date.')
    if (await send(() => handover(d, { handover_date: date, ...(plate.trim() && { plate_number: plate.trim() }) }))) onDone()
  }
  return (
    <form className="ax-act" onSubmit={submit} noValidate>
      <h3>Give the EV to the driver</h3>
      <div className="gp-two">
        <label className="gp-field">
          <span>Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="gp-field">
          <span>Plate number (optional)</span>
          <input value={plate} maxLength={20} onChange={(e) => setPlate(e.target.value.toUpperCase())} />
        </label>
      </div>
      <ErrorLine>{error}</ErrorLine>
      <div className="px-actions">
        <button className="gp-btn" disabled={busy}>
          EV given to driver
        </button>
      </div>
    </form>
  )
}

/* ---------------- EV maker: stop an approved request, or take a rented EV back ---------------- */
function CancelForm({ d, onDone }: { d: Driver; onDone: () => void }) {
  const { cancel } = useChanges()
  const { busy, error, setError, send } = useSend()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!note.trim()) return setError('Say why. The driver sees it.')
    if (await send(() => cancel(d, note.trim()))) onDone()
  }
  if (!open)
    return (
      <div className="px-actions">
        <button type="button" className="gp-btn outline" onClick={() => setOpen(true)}>
          Cancel this request
        </button>
      </div>
    )
  return (
    <form className="ax-act" onSubmit={submit} noValidate>
      <h3>Cancel this request</h3>
      <label className="gp-field">
        <span>Why?</span>
        <input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
      </label>
      <ErrorLine>{error}</ErrorLine>
      <div className="px-actions">
        <button type="button" className="gp-btn outline" onClick={() => setOpen(false)}>
          Keep it
        </button>
        <button className="gp-btn" disabled={busy}>
          Cancel request
        </button>
      </div>
    </form>
  )
}

function ReturnForm({ d, from, onDone }: { d: Driver; from: string; onDone: () => void }) {
  const { end } = useChanges()
  const { busy, error, setError, send } = useSend()
  const [date, setDate] = useState(localDate())
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!date) return setError('Choose the date.')
    if (await send(() => end(d, date))) onDone()
  }
  return (
    <form className="ax-act" onSubmit={submit} noValidate>
      <h3>The driver gave the EV back</h3>
      <label className="gp-field">
        <span>Date</span>
        <input type="date" min={from} max={localDate()} value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <ErrorLine>{error}</ErrorLine>
      <div className="px-actions">
        <button className="gp-btn outline" disabled={busy}>
          Record the return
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
      <PageHead title="Applications" sub="Drivers who asked you for a loan." />
      <NeedsApi skeleton={<ApplicationsSkeleton />}>
      <div className="gp-stats">
        <Stat label="Sent to you" value={at('sent_to_bank').length} note="not checked yet" />
        <Stat label="You are checking" value={at('bank_review').length} note="waiting for your answer" />
        <Stat label="Approved" value={approved.length} note={`${usd(sum(approved))} in loans`} />
        <Stat label="EVs given to drivers" value={at('handed_over').length} note="driver has the EV" />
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
              <Empty title={status ? 'No applications with this status' : 'No applications yet'}>They arrive when a Grab driver asks for your loan.</Empty>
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
  ['rtb', 'Rent to buy'],
] as const

export function MakerDashboard() {
  const { api } = usePortal()
  const all = useApplications()
  const { progress } = useChanges()
  const { busy, error, send } = useSend()
  const [plan, setPlan] = useState<'' | Plan>('')
  const [openId, setOpenId] = useState(() => new URLSearchParams(location.search).get('open'))
  const rows = all.filter((r) => !plan || r.a.plan === plan)
  const at = (...s: ApiStatus[]) => all.filter((r) => s.includes(r.a.status)).length
  const open = all.find((r) => r.d.id === openId)
  const next = open && NEXT[open.a.status]
  const close = () => setOpenId(null)
  return (
    <>
      <PageHead title="Applications" sub="Drivers who want your EVs." />
      <NeedsApi skeleton={<BoardSkeleton />}>
      <div className="gp-stats">
        <Stat label="To answer" value={at('sent_to_maker')} note="say yes or no" />
        <Stat label="Approved" value={at('approved')} note="order the EV now" />
        <Stat label="Getting ready" value={at('ordered', 'preparing', 'ready')} note="not picked up yet" />
        <Stat label="EVs given to drivers" value={at('handed_over') - all.filter((r) => r.a.ended_on).length} note="driver has the EV" />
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
      <div className="ax-board" role="region" aria-label="Applications by status">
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
                    <span className="px-lead-sub">{PLAN_LABEL[a.plan]}{a.loan && `, ${a.loan.bank_name}`}</span>
                    {a.handover && (
                      <span className="px-lead-sub">
                        {day(a.handover.handover_date)}
                        {a.handover.plate_number && `, ${a.handover.plate_number}`}
                      </span>
                    )}
                    {a.ended_on && <span className="px-lead-sub">Returned {day(a.ended_on)}</span>}
                  </button>
                  {s === 'ready' && !a.is_test && waitsToSign(a) && <span className="px-lead-sub">Waiting for signature</span>}
                  {n && (
                    <button type="button" className="gp-btn small outline ob-card-btn" disabled={busy || api.busy} onClick={() => send(() => progress(d, n.step))}>
                      {n.label}
                    </button>
                  )}
                  {(s === 'sent_to_maker' || (s === 'ready' && (a.is_test || !waitsToSign(a)))) && (
                    <button type="button" className="gp-btn small ob-card-btn" onClick={() => setOpenId(d.id)}>
                      {s === 'ready' ? 'EV given' : 'Decide'}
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
        <Drawer title={open.a.driver.full_name} sub={`${PLAN_LABEL[open.a.plan]}, ${open.a.ev_model.model_name}`} onClose={close}>
          <div className="ax-stack">
            <div>
              <Pill s={open.a.status} />
            </div>
            {open.a.status === 'sent_to_maker' && <DecideForm row={open} onDone={close} />}
            {open.a.status === 'ready' && (waitsToSign(open.a) && !open.a.is_test ? <p className="gp-note">Waiting for the driver to sign at {open.a.loan!.bank_name}. You can give the EV after that.</p> : <HandoverForm d={open.d} onDone={close} />)}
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
            {['approved', 'ordered', 'preparing', 'ready'].includes(open.a.status) && <CancelForm key={open.a.id} d={open.d} onDone={close} />}
            {open.a.status === 'handed_over' && open.a.plan !== 'loan' && !open.a.ended_on && open.a.handover && <ReturnForm key={open.a.id} d={open.d} from={open.a.handover.handover_date} onDone={close} />}
            <ApplicationFacts {...open} />
          </div>
        </Drawer>
      )}
      </NeedsApi>
    </>
  )
}

/* ---------------- loan portfolio: the approved loans and what drivers paid back ---------------- */
export function BankPortfolio() {
  const rows = useApplications().filter((r) => APPROVED.includes(r.a.status))
  const [openId, setOpenId] = useState<string | null>(null)
  const open = rows.find((r) => r.a.id === openId)
  const running = rows.flatMap((r) => r.a.repayment ?? [])
  const late = running.filter((r) => r.behind > 0)
  const add = (ns: (number | null)[]) => ns.reduce<number>((s, n) => s + (n ?? 0), 0)
  return (
    <>
      <PageHead title="Active loans" sub="The loans you approved. Click one to add a payment." />
      <NeedsApi skeleton={<PortfolioSkeleton />}>
      <div className="gp-stats">
        <Stat label="Approved loans" value={rows.length} note={usd(sum(rows))} />
        <Stat label="Paid back" value={usd2(add(running.map((r) => r.paid)))} note={`${running.length} ${running.length === 1 ? 'driver has' : 'drivers have'} the EV`} />
        <Stat label="Still to pay" value={usd2(add(running.map((r) => r.left)))} note="interest included" />
        <Stat label="Late" value={late.length} note={late.length ? usd2(add(late.map((r) => r.behind))) : 'nobody is late'} tone={late.length ? 'warn' : undefined} />
      </div>
      {rows.length ? (
        <div className="px-scroll">
          <table className="px-table">
            <thead>
              <tr>
                <th scope="col">Driver</th>
                <th scope="col">Loan</th>
                <th scope="col">You pay the seller</th>
                <th scope="col">Daily payment</th>
                <th scope="col">Paid back</th>
                <th scope="col">Still to pay</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ a }) => (
                <tr key={a.id} tabIndex={0} onClick={() => setOpenId(a.id)} onKeyDown={(e) => e.key === 'Enter' && setOpenId(a.id)}>
                  <th scope="row">
                    {a.driver.full_name}
                    <small>{a.ev_model.model_name}</small>
                  </th>
                  <td>
                    {usd(a.loan!.amount_usd)}
                    <small>
                      {a.loan!.term_months} months at {a.loan!.offered_rate_pct}%
                    </small>
                  </td>
                  <td>{a.loan!.payout_date ? day(a.loan!.payout_date) : '–'}</td>
                  <td>{a.loan!.daily_payment_usd == null ? '–' : usd2(a.loan!.daily_payment_usd)}</td>
                  <td>{a.repayment ? usd2(a.repayment.paid) : '–'}</td>
                  <td>{a.repayment?.left == null ? '–' : usd2(a.repayment.left)}</td>
                  <td>{a.repayment ? <Paying r={a.repayment} /> : <Pill s={a.status} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Panel>
          <Empty title="No approved loans yet">Loans you approve show here.</Empty>
        </Panel>
      )}
      </NeedsApi>
      {open && (
        <Drawer title={open.a.driver.full_name} sub={`${open.a.loan!.product_name}, ${open.a.driver.phone}`} onClose={() => setOpenId(null)}>
          <ApplicationFacts {...open} />
        </Drawer>
      )}
    </>
  )
}
