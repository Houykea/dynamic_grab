import { useState } from 'react'
import type { ReactNode } from 'react'
import './EVPledge.css'

type Stage = 1 | 2 | 3
const PLANS = [
  { yrs: 2, daily: 9.86 },
  { yrs: 3, daily: 6.85 },
  { yrs: 4, daily: 5.26 },
]
const TOTAL_MONTHS = 18

export default function EVPledge() {
  const [stage, setStage] = useState<Stage>(1)
  const [agreed, setAgreed] = useState(false)
  const [pot, setPot] = useState(12.4)
  const [months, setMonths] = useState(TOTAL_MONTHS)
  const [plan, setPlan] = useState(4)
  const [approved, setApproved] = useState(false)

  const paidOff = stage === 3
  const progress = paidOff ? 100 : Math.max(4, ((TOTAL_MONTHS - months) / TOTAL_MONTHS) * 100)
  const chosen = PLANS.find((p) => p.yrs === plan)!

  const skip = () => {
    if (months > 6) setMonths(months - 6)
    else {
      setMonths(0)
      setStage(3)
    }
  }

  const goTo = (s: Stage) => {
    if (s > 1) setAgreed(true)
    setMonths(s === 3 ? 0 : TOTAL_MONTHS)
    setApproved(false)
    setStage(s)
  }

  return (
    <div className="evp-stage">
      <div className="evp-phone">
        <header className="evp-top">
          <button className="evp-back" aria-label="Back" onClick={() => goTo(stage === 3 ? 2 : 1)}>
            ‹
          </button>
          <span className="evp-title">EV Pledge</span>
          <span className="evp-chip">IN WALLET</span>
        </header>

        <main className="evp-body">
          {stage === 1 && (
            <>
              <p className="evp-hi">Hi Dara</p>
              <h1>Pledge now, switch when your loan ends</h1>

              <div className="evp-card evp-loan">
                <div>
                  <div className="evp-small">Your LPG tuk-tuk loan</div>
                  <strong>Ends in 18 months</strong>
                </div>
                <span className="evp-badge">✓ Eligible</span>
              </div>

              <ul className="evp-rows">
                <Row icon="★" title="You get now">
                  EV-ready priority, $0.20 per trip saved in your EV pot, $0-down EV pre-approved
                </Row>
                <Row icon="✓" title="You promise">
                  Switch within 30 days of your last loan payment. One 6-month extension.
                </Row>
                <Row icon="!" title="If you don't switch" warn>
                  Priority stops and commission rises 2% for 6 months. Your pot stays yours.
                </Row>
                <Row icon="♥" title="Never penalised if">
                  Illness, accident, the bank says no, or no EV in stock
                </Row>
              </ul>

              <a className="evp-link" href="#/ev-pledge" onClick={(e) => e.preventDefault()}>
                Read the full agreement →
              </a>

              <label className="evp-check">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                <span className="evp-box" aria-hidden>{agreed ? '✓' : ''}</span>
                I agree to the EV Pledge conditions
              </label>

              <button className="evp-btn" disabled={!agreed} onClick={() => setStage(2)}>
                Sign the EV Pledge
              </button>
            </>
          )}

          {stage > 1 && (
            <>
              <span className="evp-signed">✓ Pledge signed · priority active</span>
              <h1>Your road to an EV</h1>

              <div className="evp-card evp-count">
                <div className="evp-big">{paidOff ? 'Paid off' : `LPG loan ends in ${months} months`}</div>
                <div className="evp-bar"><div style={{ width: `${progress}%` }} /></div>
                <div className="evp-small">Reminders at 90, 30 and 7 days</div>
              </div>

              {stage === 2 && (
                <>
                  <div className="evp-two">
                    <div className="evp-card">
                      <div className="evp-small">EV pot (yours)</div>
                      <div className="evp-num">${pot.toFixed(2)}</div>
                    </div>
                    <div className="evp-card">
                      <div className="evp-small">Pre-approved EV</div>
                      <div className="evp-num">$0 down</div>
                      <div className="evp-small">$5.26/day · 4 yrs</div>
                    </div>
                  </div>
                  <div className="evp-demo">
                    <button className="evp-btn ghost" onClick={() => setPot(pot + 0.2)}>Trip +$0.20</button>
                    <button className="evp-btn ghost" onClick={skip}>Skip 6 months</button>
                  </div>
                </>
              )}

              {stage === 3 && (
                <>
                  <div className="evp-card evp-hl">
                    <h2>Loan paid off! Get your EV</h2>
                    <p>Your ${pot.toFixed(2)} pot goes toward it.</p>
                  </div>
                  <div className="evp-plans" role="radiogroup" aria-label="Pay over">
                    {PLANS.map((p) => (
                      <button
                        key={p.yrs}
                        role="radio"
                        aria-checked={plan === p.yrs}
                        disabled={approved}
                        className={plan === p.yrs ? 'on' : ''}
                        onClick={() => setPlan(p.yrs)}
                      >
                        <strong>{p.yrs} yrs</strong>
                        <span>${p.daily.toFixed(2)}/day</span>
                      </button>
                    ))}
                  </div>
                  <button className="evp-btn" disabled={approved} onClick={() => setApproved(true)}>
                    {approved ? 'Approved ✓ Your EV is being prepared' : 'Get my EV with $0 down'}
                  </button>
                  {approved && (
                    <p className="evp-small evp-center">
                      ${chosen.daily.toFixed(2)}/day over {chosen.yrs} years
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </main>

        <nav className="evp-steps" aria-label="Demo state">
          {([1, 2, 3] as Stage[]).map((s) => (
            <button key={s} className={stage === s ? 'on' : ''} onClick={() => goTo(s)}>
              {s === 1 ? 'Before' : s === 2 ? 'Signed' : 'Paid off'}
            </button>
          ))}
        </nav>
      </div>
    </div>
  )
}

function Row({ icon, title, warn, children }: { icon: string; title: string; warn?: boolean; children: ReactNode }) {
  return (
    <li className="evp-row">
      <span className={'evp-ico' + (warn ? ' warn' : '')}>{icon}</span>
      <div>
        <strong>{title}</strong>
        <p>{children}</p>
      </div>
    </li>
  )
}
