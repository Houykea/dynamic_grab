import { useEffect, useRef, useState } from 'react'
import type { Nav } from './types'
import { riel } from './types'
import { Icon, TopBar } from './shell'
import type { ChargeSession, ChargeState } from './chargeData'
import {
  DEMO_CHARGER,
  DEMO_KWH,
  GRAB_DRIVER_ID,
  GRAB_PRICE,
  UC_ACCOUNT_ID,
  UC_PHONE,
  UC_PHONE_MASKED,
  UC_PRICE,
  costOf,
  rate,
  savedOf,
} from './chargeData'
import { nowTime } from './rides'
import { EV_BATTERY } from './EVHome'

/* =====================================================================
   GRAB SIDE · Wallet → Charging
   ===================================================================== */
export function ChargingScreen({ nav, c }: { nav: Nav; c: ChargeState }) {

  if (!c.linked)
    return (
      <>
        <TopBar title="Charging" onBack={nav.pop} />
        <div className="d-body">
          <section className="d-chhero">
            <span className="d-muted">Grab driver price at UnifyCharge</span>
            <b>{rate(GRAB_PRICE)}</b>
            <span>
              <s>{rate(UC_PRICE)}</s> per kWh · 15% off
            </span>
          </section>

          <ol className="d-steps">
            <li>
              <i>1</i>Link your UnifyCharge account <small>once</small>
            </li>
            <li>
              <i>2</i>Charge at any UnifyCharge station
            </li>
            <li>
              <i>3</i>Grab price is applied <small>automatically</small>
            </li>
          </ol>

          <button className="d-btn" onClick={() => nav.push('uclink')}>
            <Icon name="link" size={18} /> Link UnifyCharge
          </button>
          <p className="d-muted d-center">
            <Icon name="lock" size={14} /> You log in on UnifyCharge. Grab never sees your password.
          </p>
          <p className="d-muted d-center d-fine">No account? You can create one on the next step.</p>
        </div>
      </>
    )

  return (
    <>
      <TopBar title="Charging" onBack={nav.pop} />
      <div className="d-body">
        <div className="d-linked">
          <span className="d-linked-ico">
            <Icon name="link" size={18} />
          </span>
          <span className="d-row-txt">
            <span className="d-row-title">UnifyCharge linked ✓</span>
            <span className="d-row-sub">You pay {rate(GRAB_PRICE)}/kWh</span>
          </span>
        </div>

        <section className="d-card d-ucbal">
          <span className="d-muted">UnifyCharge balance</span>
          <b className="d-big">{riel(c.balance)}</b>
          <button className="d-btn full" onClick={() => nav.push('ucadd')}>
            <Icon name="plus" size={18} /> Top up from earnings
          </button>
        </section>

        {c.sessions.length > 0 && (
          <>
            <h3 className="d-h3">Recent charges</h3>
            <div className="d-group">
              {c.sessions.map((s, i) => (
                <div key={i} className="d-row static">
                  <span className="d-row-ico ev">
                    <Icon name="bolt" size={18} />
                  </span>
                  <span className="d-row-txt">
                    <span className="d-row-title">{s.place}</span>
                    <span className="d-row-sub">
                      {s.time} · {s.kwh.toFixed(1)} kWh
                    </span>
                  </span>
                  <span className="d-trip-amt">
                    <b>{riel(s.paid)}</b>
                    {s.saved > 0 && <span className="d-evtrip">Saved {riel(s.saved)}</span>}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="d-two">
          <button className="d-btn ghost" onClick={() => nav.reset('home')}>
            <Icon name="pin" size={18} /> Find a station
          </button>
          <button className="d-btn ghost" onClick={() => nav.push('ucapp')}>
            Open UnifyCharge
          </button>
        </div>
      </div>
    </>
  )
}

/** Confirm sheet for unlinking; lives in Account (settings), not on the Charging screen. */
export function UnlinkSheet({ onUnlink, onClose }: { onUnlink: () => void; onClose: () => void }) {
  return (
    <div className="d-scrim" onClick={onClose}>
      <div className="d-bsheet" role="dialog" aria-label="Unlink UnifyCharge" onClick={(e) => e.stopPropagation()}>
        <span className="d-grab" />
        <h3 className="d-tryh">Unlink UnifyCharge?</h3>
        <p className="d-muted">
          You'll pay {rate(UC_PRICE)}/kWh again. Your UnifyCharge balance stays in UnifyCharge.
        </p>
        <button
          className="d-btn danger"
          onClick={() => {
            onClose()
            onUnlink()
          }}
        >
          Unlink
        </button>
        <button className="d-btn ghost" onClick={onClose}>
          Keep linked
        </button>
      </div>
    </div>
  )
}

/* =====================================================================
   UNIFYCHARGE SIDE · account linking page (opened from Grab, like "Sign in with Google")
   login (phone) → SMS code → consent → back to Grab
   ===================================================================== */
type LinkStep = 'login' | 'otp' | 'consent' | 'return'

export function UCLink({ nav, onLinked }: { nav: Nav; onLinked: () => void }) {
  const [step, setStep] = useState<LinkStep>('login')
  const [phone, setPhone] = useState(UC_PHONE.replace('+855 ', ''))
  const [code, setCode] = useState('')

  // After "Allow", show a short hand-off then return to Grab
  useEffect(() => {
    if (step !== 'return') return
    const t = setTimeout(onLinked, 1200)
    return () => clearTimeout(t)
  }, [step, onLinked])

  return (
    <div className="uc">
      {/* In-app browser bar: shows the driver they are on UnifyCharge's own page */}
      <div className="uc-url">
        <button className="d-iconbtn" aria-label="Close and go back to Grab" onClick={nav.pop}>
          <Icon name="close" size={20} />
        </button>
        <span>
          <Icon name="lock" size={13} /> account.unifycharge.com
        </span>
      </div>

      <div className="uc-body">
        <div className="uc-brand">
          <span className="uc-logo">U</span>UnifyCharge
        </div>

        {step === 'login' && (
          <>
            <h2 className="uc-h">Log in to link with Grab Driver</h2>
            <label className="d-field">
              <span className="d-muted">Phone number</span>
              <span className="uc-phone">
                <span>🇰🇭 +855</span>
                <input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="Phone number" />
              </span>
            </label>
            <button className="d-btn ucb" disabled={phone.replace(/\D/g, '').length < 8} onClick={() => setStep('otp')}>
              Send code
            </button>
            <button className="d-link ucb center" onClick={() => setStep('otp')}>
              New to UnifyCharge? Create account
            </button>
          </>
        )}

        {step === 'otp' && (
          <>
            <h2 className="uc-h">Enter the 6-digit code</h2>
            <span className="d-muted">Sent by SMS to +855 {phone}</span>
            <input
              className="uc-otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              aria-label="6-digit code"
              placeholder="••••••"
            />
            <button className="uc-demo" onClick={() => setCode('123456')}>
              Demo: fill code 123456
            </button>
            <button className="d-btn ucb" disabled={code.length !== 6} onClick={() => setStep('consent')}>
              Continue
            </button>
          </>
        )}

        {step === 'consent' && (
          <>
            <div className="uc-pair" aria-hidden>
              <span className="uc-app grab">Grab</span>
              <span className="uc-dots">⋯</span>
              <span className="uc-app">U</span>
            </div>
            <h2 className="uc-h center">Grab Driver wants to link your account</h2>
            <span className="d-muted d-center">
              {UC_PHONE_MASKED} · {UC_ACCOUNT_ID}
            </span>
            <div className="uc-perm">
              <b>Grab can</b>
              <p>
                <span className="ok">✓</span>Mark you as a Grab EV driver ({GRAB_DRIVER_ID})
              </p>
              <p>
                <span className="ok">✓</span>Give you the Grab price: {rate(GRAB_PRICE)}/kWh
              </p>
              <p>
                <span className="ok">✓</span>Add money from your earnings, only when you tap
              </p>
              <b>Grab can't</b>
              <p>
                <span className="no">✕</span>See your password or code
              </p>
              <p>
                <span className="no">✕</span>Charge you without asking
              </p>
            </div>
            <button className="d-btn ucb" onClick={() => setStep('return')}>
              Allow
            </button>
            <button className="d-btn ghost" onClick={nav.pop}>
              Cancel
            </button>
          </>
        )}

        {step === 'return' && (
          <div className="uc-return" role="status">
            <span className="uc-spin" aria-hidden />
            <b>Linked. Going back to Grab…</b>
          </div>
        )}
      </div>
    </div>
  )
}

/* =====================================================================
   UNIFYCHARGE SIDE · the UnifyCharge app at the charger
   home → scan → charging → receipt
   ===================================================================== */
type UCStep = 'home' | 'scan' | 'ready' | 'charging' | 'receipt'

export function UCApp({
  nav,
  c,
  place,
  onPaid,
  onTopUpOther,
}: {
  nav: Nav
  c: ChargeState
  place: string
  onPaid: (s: ChargeSession) => void
  onTopUpOther: (amt: number) => void
}) {
  const [step, setStep] = useState<UCStep>('home')
  const [kwh, setKwh] = useState(0)
  const [done, setDone] = useState<ChargeSession | null>(null)
  const need = costOf(DEMO_KWH, c.linked)
  const low = c.balance < need
  const kwhRef = useRef(0)

  // Scanner "finds" the QR code after a moment
  useEffect(() => {
    if (step !== 'scan') return
    const t = setTimeout(() => setStep('ready'), 1400)
    return () => clearTimeout(t)
  }, [step])

  // Charging: kWh climbs to DEMO_KWH (sped up for the demo)
  useEffect(() => {
    if (step !== 'charging') return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const id = setInterval(() => {
      kwhRef.current = Math.min(DEMO_KWH, kwhRef.current + (reduce ? DEMO_KWH : 0.25))
      setKwh(kwhRef.current)
    }, 150)
    return () => clearInterval(id)
  }, [step])

  const finish = () => {
    const k = Math.max(0.1, kwhRef.current)
    const s: ChargeSession = { place, time: 'Today ' + nowTime(), kwh: k, paid: costOf(k, c.linked), saved: c.linked ? savedOf(k) : 0 }
    setDone(s)
    onPaid(s)
    setStep('receipt')
  }
  // auto-stop when full
  useEffect(() => {
    if (step === 'charging' && kwh >= DEMO_KWH) {
      const t = setTimeout(finish, 400)
      return () => clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kwh, step])

  const price = c.linked ? GRAB_PRICE : UC_PRICE
  const battery = Math.round(EV_BATTERY + (kwh / DEMO_KWH) * 30)

  return (
    <div className="uc">
      <header className="uc-top">
        <button className="d-iconbtn" aria-label="Back to Grab" onClick={nav.pop}>
          <Icon name="back" />
        </button>
        <span className="uc-brand sm">
          <span className="uc-logo">U</span>UnifyCharge
        </span>
        {c.linked ? <span className="uc-badge">Grab driver</span> : <span />}
      </header>

      <div className="uc-body">
        {step === 'home' && (
          <>
            <section className="uc-card">
              <span className="d-muted">Balance</span>
              <b className="uc-big">{riel(c.balance)}</b>
              {c.linked ? (
                <button className="d-btn uc-ghost" onClick={() => nav.push('ucadd')}>
                  Add from Grab earnings
                </button>
              ) : (
                <button className="d-btn uc-ghost" onClick={() => onTopUpOther(20000)}>
                  Top up ៛20,000 with ABA
                </button>
              )}
            </section>

            <section className="uc-card row">
              <span className="d-row-txt">
                <span className="d-muted">You're at</span>
                <span className="d-row-title">{place}</span>
              </span>
              <span className="uc-price">
                {c.linked && <s>{rate(UC_PRICE)}</s>}
                <b>{rate(price)}</b>
                <small>/kWh</small>
              </span>
            </section>

            {!c.linked && (
              <button className="uc-hint" onClick={() => nav.push('charging')}>
                Drive for Grab? Link in Grab Driver and pay <b>{rate(GRAB_PRICE)}</b> →
              </button>
            )}
            {low && <p className="uc-warn">Add at least {riel(need)} to charge {DEMO_KWH} kWh.</p>}

            <div className="uc-scanwrap">
              <button className="uc-scan" disabled={low} onClick={() => setStep('scan')} aria-label="Scan charger QR code">
                <Icon name="scan" size={34} stroke={2} />
              </button>
              <span>Scan charger</span>
            </div>
          </>
        )}

        {step === 'scan' && (
          <div className="uc-cam" role="status" aria-label="Scanning QR code">
            <span className="uc-frame" />
            <span className="uc-cam-t">Point at the QR code on the charger</span>
          </div>
        )}

        {step === 'ready' && (
          <>
            <section className="uc-card">
              <span className="d-muted">Charger found</span>
              <b className="uc-big sm">{DEMO_CHARGER.id}</b>
              <span>{DEMO_CHARGER.plug} · ✓ Fits your EV</span>
            </section>
            <section className="uc-card row">
              <span className="d-muted">Price</span>
              <span className="uc-price">
                {c.linked && <s>{rate(UC_PRICE)}</s>}
                <b>{rate(price)}</b>
                <small>/kWh</small>
              </span>
            </section>
            {c.linked && <p className="uc-note">Grab driver price applied to {UC_ACCOUNT_ID}</p>}
            <button className="d-btn ucb" onClick={() => setStep('charging')}>
              Start charging
            </button>
          </>
        )}

        {step === 'charging' && (
          <>
            <div className="uc-ring" aria-live="polite">
              <svg viewBox="0 0 120 120" width="190" height="190" aria-hidden>
                <circle cx="60" cy="60" r="52" fill="none" stroke="#E3EAF8" strokeWidth="10" />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="#155EEF"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 52}
                  strokeDashoffset={2 * Math.PI * 52 * (1 - battery / 100)}
                  transform="rotate(-90 60 60)"
                />
              </svg>
              <span>
                <b>{battery}%</b>
                <small>{kwh.toFixed(1)} kWh</small>
              </span>
            </div>
            <section className="uc-card row">
              <span className="d-muted">So far</span>
              <b className="uc-big sm">{riel(costOf(kwh, c.linked))}</b>
            </section>
            <p className="uc-note">
              {rate(price)}/kWh{c.linked ? ' · Grab driver' : ''}
            </p>
            <button className="d-btn ghost" onClick={finish}>
              Stop charging
            </button>
          </>
        )}

        {step === 'receipt' && done && (
          <>
            <div className="d-done">
              <span className="uc-check">✓</span>
              <span className="d-muted">Paid</span>
              <b className="uc-big">{riel(done.paid)}</b>
              {done.saved > 0 && <span className="d-pill">Saved {riel(done.saved)}</span>}
            </div>
            <section className="uc-receipt">
              <p>
                <span>Energy</span>
                <b>{done.kwh.toFixed(1)} kWh</b>
              </p>
              <p>
                <span>Normal price</span>
                <b>{riel(Math.round(done.kwh * UC_PRICE))}</b>
              </p>
              {done.saved > 0 && (
                <p className="green">
                  <span>Grab driver 15%</span>
                  <b>-{riel(done.saved)}</b>
                </p>
              )}
              <p className="total">
                <span>Paid from balance</span>
                <b>{riel(done.paid)}</b>
              </p>
              <p>
                <span>Balance left</span>
                <b>{riel(c.balance)}</b>
              </p>
            </section>
            {!c.linked && (
              <button className="uc-hint" onClick={() => nav.push('charging')}>
                Link Grab Driver to save {riel(savedOf(done.kwh))} next time →
              </button>
            )}
            <button className="d-btn" onClick={() => nav.reset(c.linked ? 'charging' : 'home')}>
              Back to Grab Driver
            </button>
          </>
        )}
      </div>
    </div>
  )
}
