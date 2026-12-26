/**
 * A click-through of one driver's application, for partners reading the documentation.
 * Everything here is made up and nothing calls the API. The calls and field names are the real ones.
 */
import { useState } from 'react'
import type { ApiPartnerType } from '../onboard'
import type { Method } from '../api'
import { PracticeTag } from '../ui'
import { Call } from './ApiUi'

type DemoStep = { title: string; who: string; text: string; call?: [Method, string]; send?: object; event?: string; answer?: object }

const ID = 'a1b2c3'
const APP = '/v1/applications/{id}'
const event = (id: number, type: string) => ({ id, type: 'application.' + type, application_id: ID, is_test: true })

const STEPS: Record<ApiPartnerType, DemoStep[]> = {
  bank: [
    { title: 'A driver applies', who: 'Driver', text: 'Sample Dara picks an EV and your loan in the driver app, and agrees to share their Grab earnings. Grab tells your system.', event: 'sent_to_bank', answer: event(41, 'sent_to_bank') },
    { title: 'Read the application', who: 'Your bank', text: 'Your system asks for the details of the driver, the EV and the loan.', call: ['GET', APP], answer: { id: ID, plan: 'loan', status: 'sent_to_bank', driver: { full_name: 'Sample Dara', vehicle_type: 'tuktuk' }, loan: { amount_usd: 2400, term_months: 24 } } },
    { title: 'Read the earnings', who: 'Your bank', text: 'Check what the driver earns with Grab before you decide.', call: ['GET', APP + '/income-report'], answer: { months_on_grab: 26, trips_per_month: 340, avg_monthly_earnings_usd: 430, rating: 4.9 } },
    { title: 'Start the review', who: 'Your bank', text: 'The driver sees that your bank is looking at the request.', call: ['POST', APP + '/review'], answer: { id: ID, status: 'bank_review' } },
    { title: 'Approve or reject', who: 'Your bank', text: 'To approve, send your rate and payout date. To reject, send a note with the reason.', call: ['POST', APP + '/decision'], send: { decision: 'approved', offered_rate_pct: 8, payout_date: '2027-01-15' }, answer: { id: ID, status: 'approved' } },
    { title: 'The EV is prepared', who: 'EV maker', text: 'You get an event for each step: ordered, preparing and ready. You do not need to answer.', event: 'ready', answer: event(45, 'ready') },
    { title: 'The driver gets the EV', who: 'EV maker', text: 'The EV maker records the handover and Grab tells you. The application is finished.', event: 'handed_over', answer: event(46, 'handed_over') },
  ],
  oem: [
    { title: 'An order arrives', who: 'Bank', text: 'A bank approved Sample Dara’s loan for your EV. Grab tells your system. Rentals come straight to you instead, and you approve them yourself.', event: 'approved', answer: event(41, 'approved') },
    { title: 'Read the application', who: 'You', text: 'Your system asks for the details of the driver and the EV.', call: ['GET', APP], answer: { id: ID, plan: 'loan', status: 'approved', driver: { full_name: 'Sample Dara', vehicle_type: 'tuktuk' }, ev_model: { model_name: 'Sample E-Tuk' } } },
    { title: 'Order the EV', who: 'You', text: 'Tell Grab the EV is ordered. The driver and the bank can see it.', call: ['POST', APP + '/progress'], send: { step: 'ordered' }, answer: { id: ID, status: 'ordered' } },
    { title: 'Prepare the EV', who: 'You', text: 'Send “preparing” when you start working on it.', call: ['POST', APP + '/progress'], send: { step: 'preparing' }, answer: { id: ID, status: 'preparing' } },
    { title: 'Ready to collect', who: 'You', text: 'Send “ready” when the driver can come and get it.', call: ['POST', APP + '/progress'], send: { step: 'ready' }, answer: { id: ID, status: 'ready' } },
    { title: 'Hand over the EV', who: 'You', text: 'Record the date and the plate number. The application is finished.', call: ['POST', APP + '/handover'], send: { handover_date: '2027-01-20', plate_number: 'PP 1A-2345' }, answer: { id: ID, status: 'handed_over' } },
  ],
}

export function FlowDemo({ type }: { type: ApiPartnerType }) {
  const steps = STEPS[type]
  const [at, setAt] = useState(0)
  const s = steps[at]
  const last = at === steps.length - 1
  return (
    <div className="ob-panel fd">
      <div className="ob-row between">
        <span className="ob-sub">
          Step {at + 1} of {steps.length}
        </span>
        <PracticeTag />
      </div>
      <ol className="fd-steps">
        {steps.map((x, i) => (
          <li key={x.title}>
            <button className={i < at ? 'done' : ''} aria-current={i === at ? 'step' : undefined} onClick={() => setAt(i)}>
              <span aria-hidden>{i + 1}</span>
              {x.title}
            </button>
          </li>
        ))}
      </ol>
      <div className="fd-now" aria-live="polite">
        <h3>{s.title}</h3>
        <p className="ob-sub">Who does this: {s.who}</p>
        <p>{s.text}</p>
        {s.call && <Call m={s.call[0]} path={s.call[1]} />}
        {s.send && (
          <>
            <b>You send</b>
            <pre className="gp-code">{JSON.stringify(s.send, null, 2)}</pre>
          </>
        )}
        <b>{s.event ? 'Grab sends you' : 'Part of the answer'}</b>
        <pre className="gp-code">{JSON.stringify(s.answer, null, 2)}</pre>
      </div>
      <div className="ob-row">
        <button className="gp-btn small outline" disabled={at === 0} onClick={() => setAt(at - 1)}>
          Back
        </button>
        <button className="gp-btn small" onClick={() => setAt(last ? 0 : at + 1)}>
          {last ? 'Start again' : 'Next step'}
        </button>
      </div>
    </div>
  )
}
