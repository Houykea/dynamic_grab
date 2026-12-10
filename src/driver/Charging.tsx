import { T } from '../i18n'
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
            <span className="d-muted"><T>Grab driver price at UnifyCharge</T></span>
            <b><T>{rate(GRAB_PRICE)}</T></b>
            <span>
              <s><T>{rate(UC_PRICE)}</T></s> <T>per kWh · 15% off</T>
            </span>
          </section>

          <ol className="d-steps">
            <li>
              <i>1</i><T>Link your UnifyCharge account</T> <small><T>once</T></small>
            </li>
            <li>
              <i>2</i><T>Charge at any UnifyCharge station</T>
            </li>
            <li>
              <i>3</i><T>Grab price is applied</T> <small><T>automatically</T></small>
            </li>
          </ol>

          <button className="d-btn" onClick={() => nav.push('uclink')}>
            <Icon name="link" size={18} /> <T>Link UnifyCharge</T>
          </button>
          <p className="d-muted d-center">
            <Icon name="lock" size={14} /> <T>You log in on UnifyCharge. Grab never sees your password.</T>
          </p>
          <p className="d-muted d-center d-fine"><T>No account? You can create one on the next step.</T></p>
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
            <span className="d-row-title"><T>UnifyCharge linked ✓</T></span>
            <span className="d-row-sub"><T>You pay</T> <T>{rate(GRAB_PRICE)}</T><T>/kWh</T></span>
          </span>
        </div>

        <section className="d-card d-ucbal">
          <span className="d-muted"><T>UnifyCharge balance</T></span>
          <b className="d-big"><T>{riel(c.balance)}</T></b>
          <button className="d-btn full" onClick={() => nav.push('ucadd')}>
            <Icon name="plus" size={18} /> <T>Top up from earnings</T>
          </button>
        </section>

        {c.sessions.length > 0 && (
          <>
            <h3 className="d-h3"><T>Recent charges</T></h3>
            <div className="d-group">
              {c.sessions.map((s, i) => (
                <div key={i} className="d-row static">
                  <span className="d-row-ico ev">
                    <Icon name="bolt" size={18} />
                  </span>
                  <span className="d-row-txt">
                    <span className="d-row-title"><T>{s.place}</T></span>
                    <span className="d-row-sub">
                      <T>{s.time}</T> · <T>{s.kwh.toFixed(1)}</T> <T>kWh</T>
                    </span>
                  </span>
                  <span className="d-trip-amt">
                    <b><T>{riel(s.paid)}</T></b>
                    {s.saved > 0 && <span className="d-evtrip"><T>Saved</T> <T>{riel(s.saved)}</T></span>}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="d-two">
          <button className="d-btn ghost" onClick={() => nav.reset('home')}>
            <Icon name="pin" size={18} /> <T>Find a station</T>
          </button>
          <button className="d-btn ghost" onClick={() => nav.push('ucapp')}>
            <T>Open UnifyCharge</T>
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
        <h3 className="d-tryh"><T>Unlink UnifyCharge?</T></h3>
        <p className="d-muted">
          <T>You'll pay</T> <T>{rate(UC_PRICE)}</T><T>/kWh again. Your UnifyCharge balance stays in UnifyCharge.</T>
        </p>
        <button
          className="d-btn danger"
          onClick={() => {
            onClose()
            onUnlink()
          }}
        >
          <T>Unlink</T>
        </button>
        <button className="d-btn ghost" onClick={onClose}>
          <T>Keep linked</T>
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
          <Icon name="lock" size={13} /> <T>account.unifycharge.com</T>
        </span>
      </div>

      <div className="uc-body">
        <div className="uc-brand">
          <span className="uc-logo"><T>U</T></span><T>UnifyCharge</T>
        </div>

        {step === 'login' && (
          <>
            <h2 className="uc-h"><T>Log in to link with Grab Driver</T></h2>
            <label className="d-field">
              <span className="d-muted"><T>Phone number</T></span>
              <span className="uc-phone">
                <span>🇰🇭 +855</span>
                <input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="Phone number" />
              </span>
            </label>
            <button className="d-btn ucb" disabled={phone.replace(/\D/g, '').length < 8} onClick={() => setStep('otp')}>
              <T>Send code</T>
            </button>
            <button className="d-link ucb center" onClick={() => setStep('otp')}>
              <T>New to UnifyCharge? Create account</T>
            </button>
          </>
        )}

        {step === 'otp' && (
          <>
            <h2 className="uc-h"><T>Enter the 6-digit code</T></h2>
            <span className="d-muted"><T>Sent by SMS to +855</T> <T>{phone}</T></span>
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
              <T>Demo: fill code 123456</T>
            </button>
            <button className="d-btn ucb" disabled={code.length !== 6} onClick={() => setStep('consent')}>
              <T>Continue</T>
            </button>
          </>
        )}

        {step === 'consent' && (
          <>
            <div className="uc-pair" aria-hidden>
              <span className="uc-app grab"><T>Grab</T></span>
              <span className="uc-dots">⋯</span>
              <span className="uc-app"><T>U</T></span>
            </div>
            <h2 className="uc-h center"><T>Grab Driver wants to link your account</T></h2>
            <span className="d-muted d-center">
              <T>{UC_PHONE_MASKED}</T> · <T>{UC_ACCOUNT_ID}</T>
            </span>
            <div className="uc-perm">
              <b><T>Grab can</T></b>
              <p>
                <span className="ok">✓</span><T>Mark you as a Grab EV driver (</T><T>{GRAB_DRIVER_ID}</T>)
              </p>
              <p>
                <span className="ok">✓</span><T>Give you the Grab price:</T> <T>{rate(GRAB_PRICE)}</T><T>/kWh</T>
              </p>
              <p>
                <span className="ok">✓</span><T>Add money from your earnings, only when you tap</T>
              </p>
              <b><T>Grab can't</T></b>
              <p>
                <span className="no">✕</span><T>See your password or code</T>
              </p>
              <p>
                <span className="no">✕</span><T>Charge you without asking</T>
              </p>
            </div>
            <button className="d-btn ucb" onClick={() => setStep('return')}>
              <T>Allow</T>
            </button>
            <button className="d-btn ghost" onClick={nav.pop}>
              <T>Cancel</T>
            </button>
          </>
        )}

        {step === 'return' && (
          <div className="uc-return" role="status">
            <span className="uc-spin" aria-hidden />
            <b><T>Linked. Going back to Grab…</T></b>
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
          <span className="uc-logo"><T>U</T></span><T>UnifyCharge</T>
        </span>
        {c.linked ? <span className="uc-badge"><T>Grab driver</T></span> : <span />}
      </header>

      <div className="uc-body">
        {step === 'home' && (
          <>
            <section className="uc-card">
              <span className="d-muted"><T>Balance</T></span>
              <b className="uc-big"><T>{riel(c.balance)}</T></b>
              {c.linked ? (
                <button className="d-btn uc-ghost" onClick={() => nav.push('ucadd')}>
                  <T>Add from Grab earnings</T>
                </button>
              ) : (
                <button className="d-btn uc-ghost" onClick={() => onTopUpOther(20000)}>
                  <T>Top up ៛20,000 with ABA</T>
                </button>
              )}
            </section>

            <section className="uc-card row">
              <span className="d-row-txt">
                <span className="d-muted"><T>You're at</T></span>
                <span className="d-row-title"><T>{place}</T></span>
              </span>
              <span className="uc-price">
                {c.linked && <s><T>{rate(UC_PRICE)}</T></s>}
                <b><T>{rate(price)}</T></b>
                <small><T>/kWh</T></small>
              </span>
            </section>

            {!c.linked && (
              <button className="uc-hint" onClick={() => nav.push('charging')}>
                <T>Drive for Grab? Link in Grab Driver and pay</T> <b><T>{rate(GRAB_PRICE)}</T></b> →
              </button>
            )}
            {low && <p className="uc-warn"><T>Add at least</T> <T>{riel(need)}</T> <T>to charge</T> {DEMO_KWH} <T>kWh.</T></p>}

            <div className="uc-scanwrap">
              <button className="uc-scan" disabled={low} onClick={() => setStep('scan')} aria-label="Scan charger QR code">
                <Icon name="scan" size={34} stroke={2} />
              </button>
              <span><T>Scan charger</T></span>
            </div>
          </>
        )}

        {step === 'scan' && (
          <div className="uc-cam" role="status" aria-label="Scanning QR code">
            <span className="uc-frame" />
            <span className="uc-cam-t"><T>Point at the QR code on the charger</T></span>
          </div>
        )}

        {step === 'ready' && (
          <>
            <section className="uc-card">
              <span className="d-muted"><T>Charger found</T></span>
              <b className="uc-big sm"><T>{DEMO_CHARGER.id}</T></b>
              <span><T>{DEMO_CHARGER.plug}</T> <T>· ✓ Fits your EV</T></span>
            </section>
            <section className="uc-card row">
              <span className="d-muted"><T>Price</T></span>
              <span className="uc-price">
                {c.linked && <s><T>{rate(UC_PRICE)}</T></s>}
                <b><T>{rate(price)}</T></b>
                <small><T>/kWh</T></small>
              </span>
            </section>
            {c.linked && <p className="uc-note"><T>Grab driver price applied to</T> <T>{UC_ACCOUNT_ID}</T></p>}
            <button className="d-btn ucb" onClick={() => setStep('charging')}>
              <T>Start charging</T>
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
                <small><T>{kwh.toFixed(1)}</T> <T>kWh</T></small>
              </span>
            </div>
            <section className="uc-card row">
              <span className="d-muted"><T>So far</T></span>
              <b className="uc-big sm"><T>{riel(costOf(kwh, c.linked))}</T></b>
            </section>
            <p className="uc-note">
              <T>{rate(price)}</T><T>/kWh</T><T>{c.linked ? ' · Grab driver' : ''}</T>
            </p>
            <button className="d-btn ghost" onClick={finish}>
              <T>Stop charging</T>
            </button>
          </>
        )}

        {step === 'receipt' && done && (
          <>
            <div className="d-done">
              <span className="uc-check">✓</span>
              <span className="d-muted"><T>Paid</T></span>
              <b className="uc-big"><T>{riel(done.paid)}</T></b>
              {done.saved > 0 && <span className="d-pill"><T>Saved</T> <T>{riel(done.saved)}</T></span>}
            </div>
            <section className="uc-receipt">
              <p>
                <span><T>Energy</T></span>
                <b><T>{done.kwh.toFixed(1)}</T> <T>kWh</T></b>
              </p>
              <p>
                <span><T>Normal price</T></span>
                <b><T>{riel(Math.round(done.kwh * UC_PRICE))}</T></b>
              </p>
              {done.saved > 0 && (
                <p className="green">
                  <span><T>Grab driver 15%</T></span>
                  <b>-<T>{riel(done.saved)}</T></b>
                </p>
              )}
              <p className="total">
                <span><T>Paid from balance</T></span>
                <b><T>{riel(done.paid)}</T></b>
              </p>
              <p>
                <span><T>Balance left</T></span>
                <b><T>{riel(c.balance)}</T></b>
              </p>
            </section>
            {!c.linked && (
              <button className="uc-hint" onClick={() => nav.push('charging')}>
                <T>Link Grab Driver to save</T> <T>{riel(savedOf(done.kwh))}</T> <T>next time →</T>
              </button>
            )}
            <button className="d-btn" onClick={() => nav.reset(c.linked ? 'charging' : 'home')}>
              <T>Back to Grab Driver</T>
            </button>
          </>
        )}
      </div>
    </div>
  )
}
