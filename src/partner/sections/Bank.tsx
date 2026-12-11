import { useMemo, useState } from 'react'
import { logEvent, usePortal } from '../store'
import { AFFORD_LIMIT, LOAN_RATES, PLAN_LABEL, TERMS, ago, daily, day, makerOf, modelOf, suggestRate, usd, usd2 } from '../data'
import type { Driver } from '../data'
import { Badge, Drawer, DriverCell, Empty, Icon, PageHead, Panel, Relay, StageBadge, Stat, Timeline } from '../ui'
import { linkTo } from '../../router'

const DECLINE_REASONS = [
  'Repayment above 35% of daily earnings',
  'Not enough time driving with Grab',
  'Existing loan with another lender',
  'Could not verify identity',
]

const shareOf = (d: Driver, rate: number, term = d.loan!.term) => daily(d.loan!.amount, rate, term) / d.avgDaily

/** Repayment status is simulated from the driver id so it stays stable between visits. */
const behind = (d: Driver) => parseInt(d.id.slice(2)) % 4 === 0
const daysSince = (iso?: string) => (iso ? Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400_000)) : 0)

function useBank() {
  const { db, me } = usePortal()
  return useMemo(() => {
    const mine = db.drivers.filter((d) => d.bankId === me!.id)
    const review = mine.filter((d) => d.stage === 'bank_review').sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
    const decided = mine.filter((d) => d.stage !== 'bank_review')
    const loans = decided.filter((d) => d.stage !== 'declined' && d.loan?.rate)
    return { all: db.drivers, mine, review, decided, loans }
  }, [db.drivers, me])
}

/* ---------------- overview ---------------- */
export function BankOverview() {
  const { me, db } = usePortal()
  const { all, review, decided, loans } = useBank()
  const approved = decided.filter((d) => d.stage !== 'declined').length
  const outstanding = loans.reduce((s, d) => s + d.loan!.amount, 0)
  const campaign = db.promotions.find((c) => c.partnerId === me!.id && c.status === 'live')
  return (
    <>
      <PageHead title={`Good day, ${me!.name}`} sub="Loans for Grab drivers moving to electric." />
      <div className="gp-stats">
        <Stat label="Waiting for your decision" value={review.length} note={review[0] ? `Oldest sent ${ago(review[0].updatedAt)}` : 'Queue is clear'} tone={review.length > 3 ? 'warn' : undefined} />
        <Stat label="Approval rate" value={decided.length ? Math.round((approved / decided.length) * 100) + '%' : '–'} note={`${approved} of ${decided.length} decided`} />
        <Stat label="Active EV loans" value={loans.length} note={`${usd(outstanding)} lent`} />
        <Stat label="Repayments on time" value={loans.length ? Math.round((loans.filter((d) => !behind(d)).length / loans.length) * 100) + '%' : '–'} note="Collected from daily earnings" tone="up" />
      </div>
      <Panel title="Where your drivers are">
        <Relay drivers={all.filter((d) => d.bankId === me!.id)} mine="bank" />
      </Panel>
      <div className="gp-cols">
        <Panel title="Waiting for you" action={<a className="gp-link" {...linkTo('/partner/app/applications')}>All applications</a>} flush>
          {review.length ? (
            <ul className="gp-list">
              {review.slice(0, 5).map((d) => (
                <li key={d.id}>
                  <DriverCell d={d} />
                  <span className="gp-list-meta">
                    {usd(d.loan!.amount)} over {d.loan!.term} months
                    <small>sent {ago(d.updatedAt)}</small>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No applications waiting">New ones arrive when Grab pre-qualifies a driver.</Empty>
          )}
        </Panel>
        <Panel title="Your promotion in the driver app" action={<a className="gp-link" {...linkTo('/partner/app/promotions')}>Promotions</a>}>
          {campaign ? (
            <div className="gp-campaign-mini">
              <img src={campaign.img} alt="" />
              <p>
                <b>{campaign.title}</b>
                <br />
                Shown {campaign.shown.toLocaleString()} times, {campaign.taps.toLocaleString()} taps, {campaign.leads} drivers asked for a rate.
              </p>
            </div>
          ) : (
            <Empty title="No live promotion">Submit one under Promotions. Grab reviews it and rolls it out.</Empty>
          )}
        </Panel>
      </div>
    </>
  )
}

/* ---------------- applications ---------------- */
export function BankApplications() {
  const { review, decided } = useBank()
  const [tab, setTab] = useState<'review' | 'decided'>('review')
  const [openId, setOpenId] = useState<string | null>(null)
  const rows = tab === 'review' ? review : decided
  const open = [...review, ...decided].find((d) => d.id === openId)

  return (
    <>
      <PageHead title="Loan applications" sub="Drivers Grab has pre-qualified for you. Their Grab record comes with every application." />
      <div className="gp-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'review'} onClick={() => setTab('review')}>
          Waiting for decision <Badge tone="amber">{review.length}</Badge>
        </button>
        <button role="tab" aria-selected={tab === 'decided'} onClick={() => setTab('decided')}>
          Decided <Badge>{decided.length}</Badge>
        </button>
      </div>
      <Panel flush>
        {rows.length ? (
          <div className="gp-tablewrap">
            <table className="gp-table">
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Plan</th>
                  <th className="num">Amount</th>
                  <th className="num">Daily repayment</th>
                  <th>Share of earnings</th>
                  <th>{tab === 'review' ? 'Sent' : 'Decision'}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => {
                  const rate = d.loan!.rate ?? suggestRate(d)
                  const share = shareOf(d, rate)
                  return (
                    <tr key={d.id} onClick={() => setOpenId(d.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpenId(d.id)}>
                      <td>
                        <DriverCell d={d} />
                      </td>
                      <td>{PLAN_LABEL[d.plan]}</td>
                      <td className="num">
                        {usd(d.loan!.amount)}
                        <small>{d.loan!.term} months</small>
                      </td>
                      <td className="num">
                        {usd2(daily(d.loan!.amount, rate, d.loan!.term))}
                        <small>at {rate}%</small>
                      </td>
                      <td>
                        <Afford share={share} />
                      </td>
                      <td>{tab === 'review' ? ago(d.updatedAt) : d.stage === 'declined' ? <Badge tone="red">Declined</Badge> : <StageBadge stage={d.stage} />}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={tab === 'review' ? 'No applications waiting' : 'Nothing decided yet'}>
            {tab === 'review' ? 'New applications arrive when Grab pre-qualifies a driver for your bank.' : 'Approved and declined applications appear here.'}
          </Empty>
        )}
      </Panel>
      {open && <LoanDrawer d={open} onClose={() => setOpenId(null)} />}
    </>
  )
}

export function Afford({ share }: { share: number }) {
  const over = share > AFFORD_LIMIT
  return (
    <span className={'gp-afford' + (over ? ' over' : '')} title={`Limit ${AFFORD_LIMIT * 100}%`}>
      <span className="gp-afford-bar">
        <i style={{ width: Math.min(100, (share / 0.5) * 100) + '%' }} />
        <u style={{ left: (AFFORD_LIMIT / 0.5) * 100 + '%' }} />
      </span>
      {Math.round(share * 100)}%
    </span>
  )
}

function LoanDrawer({ d, onClose }: { d: Driver; onClose: () => void }) {
  const { db, mutate, me } = usePortal()
  const pending = d.stage === 'bank_review'
  const [rate, setRate] = useState(d.loan!.rate ?? suggestRate(d))
  const [term, setTerm] = useState(d.loan!.term)
  const [reason, setReason] = useState(DECLINE_REASONS[0])
  const [declining, setDeclining] = useState(false)
  const m = modelOf(d.modelId)
  const dailyPay = daily(d.loan!.amount, rate, term)
  const share = dailyPay / d.avgDaily

  const approve = () => {
    mutate((db) => {
      const x = db.drivers.find((y) => y.id === d.id)!
      x.loan = { ...x.loan!, rate, term, decidedAt: new Date().toISOString() }
      x.stage = 'ordered'
      logEvent(x, me!.name, `Approved ${usd(x.loan.amount)} at ${rate}% over ${term} months`)
      logEvent(x, 'Grab', `Ordered ${m.name} from ${makerOf(db, x.modelId)}`)
    }, `${d.name} approved. Order sent to ${makerOf(db, d.modelId)}.`)
    onClose()
  }
  const decline = () => {
    mutate((db) => {
      const x = db.drivers.find((y) => y.id === d.id)!
      x.loan = { ...x.loan!, reason, decidedAt: new Date().toISOString() }
      x.stage = 'declined'
      logEvent(x, me!.name, 'Declined: ' + reason)
    }, `${d.name} declined. Grab will tell the driver about the rental plan.`)
    onClose()
  }
  const askDocs = () =>
    mutate((db) => {
      const x = db.drivers.find((y) => y.id === d.id)!
      x.loan!.docsRequested = true
      logEvent(x, me!.name, 'Asked for ID card and proof of address')
    }, 'Request sent to the driver’s Grab inbox')

  return (
    <Drawer
      title={d.name}
      sub={<>{d.id}, {d.area}, {d.phone}</>}
      onClose={onClose}
      footer={
        pending &&
        (declining ? (
          <>
            <label className="gp-field grow">
              <span>Reason the driver will see</span>
              <select value={reason} onChange={(e) => setReason(e.target.value)}>
                {DECLINE_REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <button className="gp-btn outline" onClick={() => setDeclining(false)}>
              Back
            </button>
            <button className="gp-btn danger" onClick={decline}>
              Decline
            </button>
          </>
        ) : (
          <>
            <button className="gp-btn outline" onClick={() => setDeclining(true)}>
              Decline
            </button>
            <button className="gp-btn outline" onClick={askDocs} disabled={d.loan!.docsRequested}>
              {d.loan!.docsRequested ? 'Documents asked' : 'Ask for documents'}
            </button>
            <button className="gp-btn" onClick={approve}>
              Approve at {rate}%
            </button>
          </>
        ))
      }
    >
      <h3 className="gp-dh">Grab record</h3>
      <dl className="gp-facts">
        <div><dt>Driving with Grab</dt><dd>{d.tenure} years</dd></div>
        <div><dt>Rating</dt><dd><Icon name="star" size={14} /> {d.rating.toFixed(2)}</dd></div>
        <div><dt>Trips, last 30 days</dt><dd>{d.trips30}</dd></div>
        <div><dt>Average earnings</dt><dd>{usd(d.avgDaily)} a day</dd></div>
      </dl>

      <h3 className="gp-dh">Request</h3>
      <dl className="gp-facts">
        <div><dt>Vehicle</dt><dd>{m.name}, {usd(m.price)}</dd></div>
        <div><dt>Manufacturer</dt><dd>{makerOf(db, d.modelId)}</dd></div>
        <div><dt>Loan amount</dt><dd>{usd(d.loan!.amount)}</dd></div>
        <div><dt>Plan</dt><dd>{PLAN_LABEL[d.plan]}</dd></div>
      </dl>

      <h3 className="gp-dh">{pending ? 'Your offer' : 'Terms'}</h3>
      {pending ? (
        <div className="gp-offer">
          <label className="gp-field">
            <span>
              Interest rate: <b>{rate}% a year</b> <small>(suggested {suggestRate(d)}% from the Grab record)</small>
            </span>
            <input type="range" min={LOAN_RATES.min} max={LOAN_RATES.max} step={0.5} value={rate} onChange={(e) => setRate(+e.target.value)} />
          </label>
          <label className="gp-field">
            <span>Term</span>
            <select value={term} onChange={(e) => setTerm(+e.target.value)}>
              {TERMS(d.modelId).map((t) => (
                <option key={t} value={t}>
                  {t} months
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <p>
          {d.stage === 'declined' ? `Declined ${day(d.loan!.decidedAt!)}: ${d.loan!.reason}` : `Approved ${day(d.loan!.decidedAt!)} at ${d.loan!.rate}% over ${d.loan!.term} months.`}
        </p>
      )}
      <div className={'gp-affordbox' + (share > AFFORD_LIMIT ? ' over' : '')}>
        <div>
          <span>Daily repayment from Grab earnings</span>
          <b>{usd2(dailyPay)}</b>
        </div>
        <div>
          <span>Share of daily earnings</span>
          <b>{Math.round(share * 100)}%</b>
        </div>
        <p>{share > AFFORD_LIMIT ? `Above the ${AFFORD_LIMIT * 100}% limit. Try a longer term or a lower rate.` : `Within the ${AFFORD_LIMIT * 100}% limit agreed with Grab.`}</p>
      </div>

      <h3 className="gp-dh">History</h3>
      <Timeline events={d.events} />
    </Drawer>
  )
}

/* ---------------- portfolio ---------------- */
export function BankPortfolio() {
  const { loans } = useBank()
  const rows = loans.map((d) => {
    const pay = daily(d.loan!.amount, d.loan!.rate!, d.loan!.term)
    const days = daysSince(d.loan!.decidedAt) // repayments start when the EV is approved
    const missed = behind(d) ? Math.min(days, 3) : 0
    return { d, pay, days, missed, paid: pay * (days - missed) }
  })
  const outstanding = rows.reduce((s, r) => s + r.d.loan!.amount - r.paid, 0)
  const collected30 = rows.reduce((s, r) => s + r.pay * Math.min(30, r.days - r.missed), 0)
  return (
    <>
      <PageHead title="Loan portfolio" sub="Grab takes the daily repayment from each driver's earnings before cash out, then sends it to you every month." />
      <div className="gp-stats">
        <Stat label="Active loans" value={rows.length} />
        <Stat label="Outstanding" value={usd(outstanding)} />
        <Stat label="Collected, last 30 days" value={usd(collected30)} tone="up" note="Before month-end remittance" />
        <Stat label="Drivers behind" value={rows.filter((r) => r.missed).length} note="Missed at least one day" tone={rows.some((r) => r.missed) ? 'warn' : undefined} />
      </div>
      <Panel flush>
        {rows.length ? (
          <div className="gp-tablewrap">
            <table className="gp-table">
              <thead>
                <tr>
                  <th>Driver</th>
                  <th className="num">Loan</th>
                  <th className="num">Daily</th>
                  <th className="num">Repaid</th>
                  <th>Vehicle</th>
                  <th>Repayments</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ d, pay, paid, missed }) => (
                  <tr key={d.id} className="static">
                    <td>
                      <DriverCell d={d} />
                    </td>
                    <td className="num">
                      {usd(d.loan!.amount)}
                      <small>
                        {d.loan!.rate}%, {d.loan!.term} mo
                      </small>
                    </td>
                    <td className="num">{usd2(pay)}</td>
                    <td className="num">
                      {usd(paid)}
                      <small>{Math.round((paid / d.loan!.amount) * 100)}%</small>
                    </td>
                    <td>
                      <StageBadge stage={d.stage} />
                    </td>
                    <td>{missed ? <Badge tone="red">{missed} days missed</Badge> : <Badge tone="green">On time</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No active loans yet">Approved applications become loans here.</Empty>
        )}
      </Panel>
      <p className="gp-fine">Missed days are carried to the next day's earnings first.</p>
    </>
  )
}
