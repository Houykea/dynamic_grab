import { T, useT } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import type { Nav } from './types'
import { riel } from './types'
import { Icon, TopBar } from './shell'
import type { ChargeSession, ChargeState } from './chargeData'
import { GRAB_DRIVER_ID, UC_ACCOUNT_ID, UC_PHONE, UC_PHONE_MASKED, bestDiscount, kwhToday, partnerCount, rate } from './chargeData'
import { nowTime } from './rides'
import { EV_BATTERY, LabelPill } from './EVHome'
import { Legend } from './Legend'
import type { ChargeStation, VehicleType } from './partner/network'
import { DAILY_CAP, DEMO_KWH, VEHICLE_LABEL, operatorOf } from './partner/network'
import type { Driver, LockedPrice } from './partner/pricing'
import { bill, decidePrice } from './partner/pricing'
import { plugFit } from './partner/labels'
import { activeRule } from './partner/rules'
import { useRules } from './partner/ucnet'
import type { ChargeProfile } from './partner/points'
import { HowYouCharge } from './Points'

/* =====================================================================
   GRAB SIDE · Wallet → Charging
   ===================================================================== */
export function ChargingScreen({ nav, c, model, profile }: { nav: Nav; c: ChargeState; model?: string; profile?: ChargeProfile }) {
  const howCard = model && profile && <HowYouCharge model={model} profile={profile} onMap={() => nav.reset('home')} />
  const rules = useRules()
  const [legend, setLegend] = useState(false)
  const best = bestDiscount(rules)
  const n = partnerCount(rules)
  const legendLine = (
    <button className="d-legendline" onClick={() => setLegend(true)}>
      <Icon name="help" size={16} />
      <span><T>Grab price only at Grab partner stations</T></span>
      <b><T>Labels</T></b>
    </button>
  )

  return (
    <div className="d-col rel">
      <TopBar title="Charging" onBack={nav.pop} />
      {!c.linked ? (
        <div className="d-body">
          {howCard}
          <section className="d-chhero">
            <span className="d-muted"><T>At Grab partner stations</T></span>
            <b><T>Up to</T> {best}%</b>
            <span><T>off charging · each station sets its own price</T></span>
          </section>

          <ol className="d-steps">
            <li>
              <i>1</i><T>Link your UnifyCharge account</T> <small><T>once</T></small>
            </li>
            <li>
              <i>2</i><T>Charge at a Grab partner station</T>
            </li>
            <li>
              <i>3</i><T>Grab price is applied</T> <small><T>automatically</T></small>
            </li>
          </ol>

          <button className="d-btn" onClick={() => nav.push('uclink')}>
            <Icon name="link" size={18} /> <T>Link UnifyCharge</T>
          </button>
          {legendLine}
          <p className="d-muted d-center">
            <Icon name="lock" size={14} /> <T>You log in on UnifyCharge. Grab never sees your password.</T>
          </p>
        </div>
      ) : (
        <div className="d-body">
          <div className="d-linked">
            <span className="d-linked-ico">
              <Icon name="link" size={18} />
            </span>
            <span className="d-row-txt">
              <span className="d-row-title"><T>UnifyCharge linked ✓</T></span>
              <span className="d-row-sub">
                <T>Grab price at</T> {n} <T>partner stations</T>
              </span>
            </span>
          </div>

          <section className="d-card d-ucbal">
            <span className="d-muted"><T>UnifyCharge balance</T></span>
            <b className="d-big"><T>{riel(c.balance)}</T></b>
            <button className="d-btn full" onClick={() => nav.push('ucadd')}>
              <Icon name="plus" size={18} /> <T>Top up from earnings</T>
            </button>
          </section>

          {howCard}
          {legendLine}

          {c.sessions.length > 0 && (
            <>
              <h3 className="d-h3"><T>Recent charges</T></h3>
              <div className="d-group">
                {c.sessions.map((s) => (
                  <div key={s.id} className="d-row static">
                    <span className="d-row-ico ev">
                      <Icon name="bolt" size={18} />
                    </span>
                    <span className="d-row-txt">
                      <span className="d-row-title">
                        <T>{s.place}</T>
                        {s.network === 'roaming' && <span className="d-lbl blue mini"><T>ROAMING</T></span>}
                      </span>
                      <span className="d-row-sub">
                        <T>{s.time}</T> · <T>{s.kwh.toFixed(1)}</T> <T>kWh</T>
                      </span>
                    </span>
                    <span className="d-trip-amt">
                      <b><T>{riel(s.paid)}</T></b>
                      {s.saved > 0 ? (
                        <span className="d-evtrip"><T>Saved</T> <T>{riel(s.saved)}</T></span>
                      ) : (
                        <span className="d-lbl grey mini"><T>Normal price</T></span>
                      )}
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
      )}
      {legend && <Legend onClose={() => setLegend(false)} />}
    </div>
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
          <T>You'll pay the normal price at every station. Your UnifyCharge balance stays in UnifyCharge.</T>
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
   login (phone) → SMS code → consent → back to Grab. On Allow, UnifyCharge tags the
   account GRAB_EV with the driver's vehicle type.
   ===================================================================== */
type LinkStep = 'login' | 'otp' | 'consent' | 'return'

export function UCLink({ nav, vehicleType, onLinked }: { nav: Nav; vehicleType: VehicleType; onLinked: () => void }) {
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
                <span className="ok">✓</span>
                <span>
                  <T>Mark you as a Grab EV driver</T> ({GRAB_DRIVER_ID} · <T>{VEHICLE_LABEL[vehicleType]}</T>)
                </span>
              </p>
              <p>
                <span className="ok">✓</span><T>Give you the Grab price at Grab partner stations</T>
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
   home → scan → ready (price locked) → charging → receipt
   direct  station: receipt at once, money to the station operator
   roaming station: "Finalising with operator" until the partner network's CDR arrives
   ===================================================================== */
type UCStep = 'home' | 'scan' | 'ready' | 'charging' | 'finalising' | 'receipt'

const newSessionId = () => 'S-' + Date.now().toString(36).toUpperCase().slice(-6)

export function UCApp({
  nav,
  c,
  station,
  driver,
  onFinish,
  onTopUpOther,
}: {
  nav: Nav
  c: ChargeState
  station: ChargeStation
  driver: Driver
  onFinish: (s: ChargeSession) => void
  onTopUpOther: (amt: number) => void
}) {
  const { t } = useT()
  const rules = useRules()
  const [step, setStep] = useState<UCStep>('home')
  const [kwh, setKwh] = useState(0)
  const [lock, setLock] = useState<LockedPrice | null>(null)
  const [done, setDone] = useState<ChargeSession | null>(null)
  const kwhRef = useRef(0)

  const vt = driver.vehicleType
  const target = DEMO_KWH[vt]
  const op = operatorOf(station)
  const roaming = station.network === 'roaming'
  const fits = plugFit(station, vt)
  const plug = station.connectors.find((x) => x.fits.includes(vt)) ?? station.connectors[0]
  const today = kwhToday(c)
  const cap = DAILY_CAP[vt]

  // Before the scan: what this driver would pay here right now. At "Start charging" it is locked.
  const quote = lock ?? decidePrice(driver, station, rules, 0) // preview only; the time is set when locked
  const need = bill(quote, target, today, cap).paid
  const low = c.balance < need
  const partner = activeRule(rules, station.id)

  // Scanner "finds" the QR code after a moment
  useEffect(() => {
    if (step !== 'scan') return
    const id = setTimeout(() => setStep('ready'), 1400)
    return () => clearTimeout(id)
  }, [step])

  // Charging: kWh climbs to the target (sped up for the demo)
  useEffect(() => {
    if (step !== 'charging') return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const id = setInterval(() => {
      kwhRef.current = Math.min(target, kwhRef.current + (reduce ? target : target / 40))
      setKwh(kwhRef.current)
    }, 150)
    return () => clearInterval(id)
  }, [step, target])

  // Roaming: the receipt is final once UnifyCharge has the partner network's CDR (record arrives in Grab state)
  const arrived = done && c.sessions.some((x) => x.id === done.id)
  useEffect(() => {
    if (step === 'finalising' && arrived) {
      const id = setTimeout(() => setStep('receipt'), 0)
      return () => clearTimeout(id)
    }
  }, [step, arrived])

  const start = () => {
    setLock(decidePrice(driver, station, rules, Date.now())) // price + rule version fixed for this session
    setStep('charging')
  }

  const finish = () => {
    const k = Math.round(Math.max(0.1, kwhRef.current) * 10) / 10
    const b = bill(lock!, k, today, cap)
    const s: ChargeSession = {
      id: newSessionId(),
      stationId: station.id,
      place: station.name,
      network: station.network,
      operatorName: op.name,
      time: 'Today ' + nowTime(),
      kwh: b.kwh,
      kwhOverCap: b.kwhOverCap,
      normalAmount: b.normalAmount,
      paid: b.paid,
      saved: b.saved,
      ruleVersion: lock!.ruleVersion,
    }
    setDone(s)
    onFinish(s)
    setStep(roaming ? 'finalising' : 'receipt')
  }
  // auto-stop when full
  useEffect(() => {
    if (step === 'charging' && kwh >= target) {
      const id = setTimeout(finish, 400)
      return () => clearTimeout(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kwh, step])

  const battery = Math.min(100, Math.round(EV_BATTERY + (kwh / target) * 30))
  const live = lock ? bill(lock, kwh, today, cap) : null

  const priceBox = (
    <span className="uc-price">
      {quote.grab && <s><T>{rate(quote.normalPrice)}</T></s>}
      <b><T>{rate(quote.price)}</T></b>
      <small><T>/kWh</T></small>
    </span>
  )
  const roamBadge = roaming && <span className="d-lbl blue"><T>ROAMING</T></span>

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
                <span className="d-row-title"><T>{station.name}</T></span>
                <span className="d-lbls">
                  {roamBadge}
                  {partner ? (
                    <LabelPill l={{ kind: 'partner', text: 'Grab partner', tone: 'green' }} />
                  ) : (
                    <LabelPill l={{ kind: 'normal', text: 'Normal price', tone: 'grey' }} />
                  )}
                </span>
              </span>
              {priceBox}
            </section>

            {partner && !c.linked && (
              <button className="uc-hint" onClick={() => nav.push('charging')}>
                <T>Drive for Grab? Link in Grab Driver and pay</T> <b><T>{rate(partner.price)}</T></b> <T>here</T> →
              </button>
            )}
            {!fits && <p className="uc-warn"><T>No plug here fits your EV.</T></p>}
            {fits && low && (
              <p className="uc-warn">
                {t('Add at least {amt} to charge {kwh} kWh.', { amt: riel(need), kwh: target })}
              </p>
            )}

            <div className="uc-scanwrap">
              <button className="uc-scan" disabled={low || !fits} onClick={() => setStep('scan')} aria-label="Scan charger QR code">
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
              <b className="uc-big sm">{station.id.toUpperCase()}-03</b>
              <span><T>{plug.label}</T> <T>· ✓ Fits your EV</T></span>
              {roamBadge}
            </section>
            <section className="uc-card row">
              <span className="d-muted"><T>Price</T></span>
              {priceBox}
            </section>
            <p className="uc-note">
              <T>{quote.grab ? 'Grab partner price. Locked when you start.' : 'Normal price. This station is not a Grab partner.'}</T>
            </p>
            <button className="d-btn ucb" onClick={start}>
              <T>Start charging</T>
            </button>
          </>
        )}

        {step === 'charging' && live && (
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
              <b className="uc-big sm"><T>{riel(live.paid)}</T></b>
            </section>
            <p className="uc-note">
              <T>{rate(lock!.price)}</T><T>/kWh</T>
              <T>{lock!.grab ? ' · Grab partner price' : ''}</T>
            </p>
            <button className="d-btn ghost" onClick={finish}>
              <T>Stop charging</T>
            </button>
          </>
        )}

        {step === 'finalising' && (
          <div className="uc-return" role="status">
            <span className="uc-spin" aria-hidden />
            <b><T>Finalising with operator</T></b>
            <span className="d-muted d-center">{t('Waiting for the final bill from {op}', { op: op.name })}</span>
          </div>
        )}

        {step === 'receipt' && done && (
          <>
            <div className="d-done">
              <span className="uc-check">✓</span>
              <span className="d-muted"><T>Paid</T></span>
              <b className="uc-big"><T>{riel(done.paid)}</T></b>
              {done.saved > 0 && <span className="d-pill"><T>Saved</T> <T>{riel(done.saved)}</T></span>}
              {roamBadge}
            </div>
            <section className="uc-receipt">
              <p>
                <span><T>Energy</T></span>
                <b><T>{done.kwh.toFixed(1)}</T> <T>kWh</T></b>
              </p>
              <p>
                <span><T>Normal price</T></span>
                <b><T>{riel(done.normalAmount)}</T></b>
              </p>
              {done.saved > 0 && (
                <p className="green">
                  <span><T>Grab partner price</T></span>
                  <b>-<T>{riel(done.saved)}</T></b>
                </p>
              )}
              {done.kwhOverCap > 0 && (
                <p>
                  <span>{t('Above daily cap: {kwh} kWh at normal price', { kwh: done.kwhOverCap.toFixed(1) })}</span>
                  <b />
                </p>
              )}
              <p className="total">
                <span><T>Paid from balance</T></span>
                <b><T>{riel(done.paid)}</T></b>
              </p>
              <p>
                <span><T>{roaming ? 'Paid via UnifyCharge to' : 'Paid to'}</T></span>
                <b><T>{op.name}</T></b>
              </p>
              <p>
                <span><T>Balance left</T></span>
                <b><T>{riel(c.balance)}</T></b>
              </p>
            </section>
            <p className="d-muted d-fine">
              {done.ruleVersion ? t('Grab price rule v{v}', { v: done.ruleVersion }) : t('No Grab price at this station')} · <T>Sample data</T>
            </p>
            {!c.linked && partner && (
              <button className="uc-hint" onClick={() => nav.push('charging')}>
                <T>Link Grab Driver to pay</T> <T>{rate(partner.price)}</T> <T>here next time →</T>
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
