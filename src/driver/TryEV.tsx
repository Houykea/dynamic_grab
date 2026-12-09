import { useEffect, useState } from 'react'
import type { Nav, OfferId } from './types'
import type { Vehicle } from './vehicle'
import { EV_MODELS } from './vehicle'
import { Icon, TopBar } from './shell'

export type TryStep = 'own' | 'options' | 'register' | 'done'

/**
 * "Try out EV" funnel:
 * 1. interest is recorded on entry (lead)  2. do you already have an EV?
 * 3a. no  → pre-qualified from the Grab profile → pick Rent / Own / Smart Loan
 * 3b. yes → update the vehicle on the profile → in review
 */
export default function TryEV({
  nav,
  vehicle,
  onLead,
  onRegisterEV,
  step,
  setStep,
  onApprove,
}: {
  nav: Nav
  vehicle: Vehicle
  onLead: () => void
  onRegisterEV: (v: Vehicle) => void
  step: TryStep
  setStep: (s: TryStep) => void
  onApprove?: () => void
}) {

  // 1. Record interest as soon as the driver shows intent (Grab gets the lead even if they stop here)
  useEffect(() => {
    onLead()
  }, [onLead])

  const back = () => {
    if (step === 'options' || step === 'register') setStep('own')
    else nav.pop()
  }
  const title = { own: 'Try out EV', options: 'Ways to get an EV', register: 'Add your EV', done: 'EV submitted' }[step]

  return (
    <>
      <TopBar title={title} onBack={back} />
      <div className="d-body">
        {step === 'own' && <OwnQuestion onNo={() => setStep('options')} onYes={() => setStep('register')} />}
        {step === 'options' && <Options nav={nav} />}
        {step === 'register' && (
          <Register
            vehicle={vehicle}
            onSubmit={(v) => {
              onRegisterEV(v)
              setStep('done')
            }}
          />
        )}
        {step === 'done' && <Done nav={nav} vehicle={vehicle} onApprove={onApprove} />}
      </div>
    </>
  )
}

/* ---------- 2. Do you already have an EV? ---------- */
function OwnQuestion({ onNo, onYes }: { onNo: () => void; onYes: () => void }) {
  return (
    <>
      <div className="d-lead" role="status">
        <span>✓</span>
        You're on the list. Grab will contact you about EV offers.
      </div>
      <h2 className="d-tryh">Do you already have an EV?</h2>
      <button className="d-choice" onClick={onNo}>
        <span className="d-choice-ico grey">
          <Icon name="car" size={22} />
        </span>
        <span className="d-row-txt">
          <span className="d-row-title">No, not yet</span>
          <span className="d-row-sub">See ways to get one</span>
        </span>
        <span className="d-chev">
          <Icon name="chevron" size={18} />
        </span>
      </button>
      <button className="d-choice" onClick={onYes}>
        <span className="d-choice-ico">
          <Icon name="bolt" size={22} />
        </span>
        <span className="d-row-txt">
          <span className="d-row-title">Yes, I have one</span>
          <span className="d-row-sub">Add it to your profile</span>
        </span>
        <span className="d-chev">
          <Icon name="chevron" size={18} />
        </span>
      </button>
    </>
  )
}

/* ---------- 3a. Pre-qualified + three ways ---------- */
const WAYS: { id: OfferId; title: string; price: string; unit: string; sub: string; tag?: string }[] = [
  { id: 'rent', title: 'Rent an EV', price: '$5', unit: '/day', sub: 'No deposit · stop anytime', tag: 'Best to start' },
  { id: 'own', title: 'Own as you drive', price: '$5.26', unit: '/day', sub: 'Trade in your tuk-tuk · $0 down' },
  { id: 'loan', title: 'EV Smart Loan', price: '5–10%', unit: '/yr', sub: 'Buy your own EV · Grab bank partners' },
]

function Options({ nav }: { nav: Nav }) {
  return (
    <>
      <section className="d-qual" aria-label="Pre-qualification">
        <div className="d-qual-h">
          <span className="d-qual-badge">✓</span>
          <span>
            <b>You're pre-qualified</b>
            <small>Checked from your Grab profile</small>
          </span>
        </div>
        <ul>
          <li>
            <span className="ok">✓</span> 2+ years driving with Grab
          </li>
          <li>
            <span className="ok">✓</span> Rating 5.0 · 100% completion
          </li>
          <li>
            <span className="warn">!</span> Tuk-tuk loan: 18 months left
          </li>
        </ul>
      </section>

      <h3 className="d-h3">Pick how you start</h3>
      <div className="d-ways">
        {WAYS.map((w) => (
          <button key={w.id} className="d-way" onClick={() => nav.offer(w.id)}>
            <span className="d-row-txt">
              <span className="d-row-title">
                {w.title} {w.tag && <span className="d-pill">{w.tag}</span>}
              </span>
              <span className="d-row-sub">{w.sub}</span>
            </span>
            <span className="d-way-price">
              {w.price}
              <small>{w.unit}</small>
            </span>
            <span className="d-chev">
              <Icon name="chevron" size={18} />
            </span>
          </button>
        ))}
      </div>
      <p className="d-muted d-fine">Final approval by Grab and the bank partner.</p>
    </>
  )
}

/* ---------- 3b. Already own an EV: update the vehicle on the profile ---------- */
function Register({ vehicle, onSubmit }: { vehicle: Vehicle; onSubmit: (v: Vehicle) => void }) {
  const [kind, setKind] = useState<'EV tuk-tuk' | 'EV motorbike'>('EV tuk-tuk')
  const [model, setModel] = useState('')
  const [plate, setPlate] = useState('')
  const [doc, setDoc] = useState(false)
  const ok = model && plate.trim().length >= 4 && doc

  return (
    <>
      <section className="d-curveh">
        <span className="d-muted">Current vehicle on your profile</span>
        <div className="d-curveh-row">
          <span className="d-choice-ico grey">
            <Icon name="car" size={20} />
          </span>
          <span className="d-row-txt">
            <span className="d-row-title">{vehicle.kind}</span>
            <span className="d-row-sub">
              {vehicle.model} · {vehicle.plate}
            </span>
          </span>
          <span className="d-pill grey">Will be replaced</span>
        </div>
      </section>

      <div className="d-field">
        <span className="d-muted">Your EV</span>
        <div className="d-seg">
          {(['EV tuk-tuk', 'EV motorbike'] as const).map((k) => (
            <button
              key={k}
              className={kind === k ? 'on' : ''}
              onClick={() => {
                setKind(k)
                setModel('')
              }}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      <label className="d-field">
        <span className="d-muted">Brand and model</span>
        <select className="d-input" value={model} onChange={(e) => setModel(e.target.value)}>
          <option value="">Choose…</option>
          {EV_MODELS[kind].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>

      <label className="d-field">
        <span className="d-muted">Plate number</span>
        <input className="d-input" placeholder="e.g. 2AB-1234" value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} />
      </label>

      <button className={'d-upload' + (doc ? ' done' : '')} onClick={() => setDoc(!doc)}>
        <Icon name={doc ? 'shield' : 'plus'} size={20} />
        {doc ? 'Registration card added ✓' : 'Add photo of vehicle registration card'}
      </button>

      <button className="d-btn" disabled={!ok} onClick={() => onSubmit({ kind, model, plate: plate.trim(), status: 'review' })}>
        Submit my EV
      </button>
    </>
  )
}

/* ---------- Submitted ---------- */
function Done({ nav, vehicle, onApprove }: { nav: Nav; vehicle: Vehicle; onApprove?: () => void }) {
  return (
    <>
      <div className="d-done">
        <span className="d-qual-badge big">✓</span>
        <h2 className="d-tryh">Thanks! We're checking your EV</h2>
        <p className="d-muted">
          {vehicle.kind} · {vehicle.model} · {vehicle.plate}
        </p>
        <span className="d-pill">In review · 1–2 days</span>
      </div>
      <section className="d-card">
        <span className="d-muted">After approval you get</span>
        <ul className="d-points">
          <li>
            <span>✓</span>10–20% off at partner charging stations
          </li>
          <li>
            <span>✓</span>EV badge shown to passengers
          </li>
          <li>
            <span>✓</span>EV-only incentives
          </li>
        </ul>
      </section>
      <button className="d-btn" onClick={() => nav.reset('home')}>
        Back to Home
      </button>
      {onApprove && (
        <button className="d-demo" onClick={onApprove}>
          Demo · approve my EV now
        </button>
      )}
    </>
  )
}
