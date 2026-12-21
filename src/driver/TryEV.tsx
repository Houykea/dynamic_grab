import { T } from '../i18n'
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
        <T>You're on the list. Grab will contact you about EV offers.</T>
      </div>
      <h2 className="d-tryh"><T>Do you already have an EV?</T></h2>
      <button className="d-choice" onClick={onNo}>
        <span className="d-choice-ico grey">
          <Icon name="car" size={22} />
        </span>
        <span className="d-row-txt">
          <span className="d-row-title"><T>No, not yet</T></span>
          <span className="d-row-sub"><T>See ways to get one</T></span>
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
          <span className="d-row-title"><T>Yes, I have one</T></span>
          <span className="d-row-sub"><T>Add it to your profile</T></span>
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
            <b><T>You're pre-qualified</T></b>
            <small><T>Checked from your Grab profile</T></small>
          </span>
        </div>
        <ul>
          <li>
            <span className="ok">✓</span> <T>2+ years driving with Grab</T>
          </li>
          <li>
            <span className="ok">✓</span> <T>Rating 5.0 · 100% completion</T>
          </li>
          <li>
            <span className="warn">!</span> <T>Tuk-tuk loan: 18 months left</T>
          </li>
        </ul>
      </section>

      <h3 className="d-h3"><T>Pick how you start</T></h3>
      <div className="d-ways">
        {WAYS.map((w) => (
          <button key={w.id} className="d-way" onClick={() => nav.offer(w.id)}>
            <span className="d-row-txt">
              <span className="d-row-title">
                <T>{w.title}</T> {w.tag && <span className="d-pill"><T>{w.tag}</T></span>}
              </span>
              <span className="d-row-sub"><T>{w.sub}</T></span>
            </span>
            <span className="d-way-price">
              <T>{w.price}</T>
              <small><T>{w.unit}</T></small>
            </span>
            <span className="d-chev">
              <Icon name="chevron" size={18} />
            </span>
          </button>
        ))}
      </div>
      <p className="d-muted d-fine"><T>Final approval by Grab and the bank partner.</T></p>
    </>
  )
}

/* ---------- 3b. Already own an EV: update the vehicle on the profile ---------- */
function Register({ vehicle, onSubmit }: { vehicle: Vehicle; onSubmit: (v: Vehicle) => void }) {
  const [kind, setKind] = useState<'EV tuk-tuk' | 'EV motorbike' | 'EV car'>('EV tuk-tuk')
  const [model, setModel] = useState('')
  const [plate, setPlate] = useState('')
  const [doc, setDoc] = useState(false)
  const ok = model && plate.trim().length >= 4 && doc

  return (
    <>
      <section className="d-curveh">
        <span className="d-muted"><T>Current vehicle on your profile</T></span>
        <div className="d-curveh-row">
          <span className="d-choice-ico grey">
            <Icon name="car" size={20} />
          </span>
          <span className="d-row-txt">
            <span className="d-row-title"><T>{vehicle.kind}</T></span>
            <span className="d-row-sub">
              <T>{vehicle.model}</T> · <T>{vehicle.plate}</T>
            </span>
          </span>
          <span className="d-pill grey"><T>Will be replaced</T></span>
        </div>
      </section>

      <div className="d-field">
        <span className="d-muted"><T>Your EV</T></span>
        <div className="d-seg">
          {(['EV tuk-tuk', 'EV motorbike', 'EV car'] as const).map((k) => (
            <button
              key={k}
              className={kind === k ? 'on' : ''}
              onClick={() => {
                setKind(k)
                setModel('')
              }}
            >
              <T>{k}</T>
            </button>
          ))}
        </div>
      </div>

      <label className="d-field">
        <span className="d-muted"><T>Brand and model</T></span>
        <select className="d-input" value={model} onChange={(e) => setModel(e.target.value)}>
          <option value=""><T>Choose…</T></option>
          {EV_MODELS[kind].map((m) => (
            <option key={m} value={m}><T>{m}</T></option>
          ))}
        </select>
      </label>

      <label className="d-field">
        <span className="d-muted"><T>Plate number</T></span>
        <input className="d-input" placeholder="e.g. 2AB-1234" value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} />
      </label>

      <button className={'d-upload' + (doc ? ' done' : '')} onClick={() => setDoc(!doc)}>
        <Icon name={doc ? 'shield' : 'plus'} size={20} />
        <T>{doc ? 'Registration card added ✓' : 'Add photo of vehicle registration card'}</T>
      </button>

      <button className="d-btn" disabled={!ok} onClick={() => onSubmit({ kind, model, plate: plate.trim(), status: 'review' })}>
        <T>Submit my EV</T>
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
        <h2 className="d-tryh"><T>Thanks! We're checking your EV</T></h2>
        <p className="d-muted">
          <T>{vehicle.kind}</T> · <T>{vehicle.model}</T> · <T>{vehicle.plate}</T>
        </p>
        <span className="d-pill"><T>In review · 1–2 days</T></span>
      </div>
      <section className="d-card">
        <span className="d-muted"><T>After approval you get</T></span>
        <ul className="d-points">
          <li>
            <span>✓</span><T>10–20% off at partner charging stations</T>
          </li>
          <li>
            <span>✓</span><T>EV badge shown to passengers</T>
          </li>
          <li>
            <span>✓</span><T>EV-only incentives</T>
          </li>
        </ul>
      </section>
      <button className="d-btn" onClick={() => nav.reset('home')}>
        <T>Back to Home</T>
      </button>
      {onApprove && (
        <button className="d-demo" onClick={onApprove}>
          <T>Demo · approve my EV now</T>
        </button>
      )}
    </>
  )
}
