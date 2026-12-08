import { useEffect, useState } from 'react'
import type { Dispatch, ReactElement, SetStateAction } from 'react'
import './App.css'

/* ---------- helpers ---------- */
const RATE = 4000 // KHR per USD (assumption)
const khr = (n: number) => Math.round(n).toLocaleString('en-US') + '៛'
const usd = (n: number) => (n < 0 ? '-' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('en-US')
function pmt(principal: number, apr: number, months: number) {
  if (principal <= 0) return 0
  const r = apr / 12
  return (principal * r) / (1 - Math.pow(1 + r, -months))
}

/** useState that survives a page refresh. */
function usePersist<T>(key: string, init: T): [T, Dispatch<SetStateAction<T>>] {
  const [v, setV] = useState<T>(() => {
    try {
      const s = localStorage.getItem('gev:' + key)
      return s !== null ? (JSON.parse(s) as T) : init
    } catch {
      return init
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('gev:' + key, JSON.stringify(v))
    } catch {
      /* storage unavailable */
    }
  }, [key, v])
  return [v, setV]
}

/* ---------- assumptions (illustrative) ---------- */
const GAS_FARE = 8000 // KHR kept per trip, gas tuk-tuk, after fuel
const EV_FARE = 9900 // KHR kept per trip, EV tuk-tuk, after energy
const TRIPS_PER_DAY = 10
const WORK_DAYS = 26
const EV_PRICE = 4100 // USD, Grab fleet price
const LIST_PRICE = 4999
const TRADE_IN = 1000
const APR = 0.18
const ENERGY_GAIN_USD = 93 // (9,900-8,000) x 195 trips / 4,000
const GRAB_BONUS_USD = 47 // EV driver incentive (assumption)
const REBATE = 0.15 // Grab-funded charging rebate (assumption)
const DAY_EARNINGS = 95000 // KHR in a simulated EV day
const WELCOME_CREDIT = 40000

type Station = {
  id: string
  name: string
  type: 'AC' | 'DC' | 'SWAP'
  src: 'unify' | 'swap'
  price: number
  free: number
  dist: number
  x: number
  y: number
}
const STATIONS: Station[] = [
  { id: 'A', name: 'UnifyCharge · Toul Kork Hub', type: 'AC', src: 'unify', price: 1050, free: 3, dist: 0.8, x: 70, y: 70 },
  { id: 'B', name: 'UnifyCharge · Chbar Ampov', type: 'DC', src: 'unify', price: 1350, free: 1, dist: 2.4, x: 235, y: 115 },
  { id: 'C', name: 'ONiON swap · Russian Blvd', type: 'SWAP', src: 'swap', price: 8000, free: 5, dist: 1.6, x: 140, y: 190 },
  { id: 'D', name: 'UnifyCharge · Sen Sok', type: 'AC', src: 'unify', price: 1050, free: 0, dist: 3.9, x: 285, y: 205 },
]

type StepDef = { id: string; label: string; title: string; sub: string; group: string }
const STEPS: StepDef[] = [
  { id: 'attract', label: 'Attract', title: 'Same trip. More money.', sub: 'See what an EV adds to every fare.', group: 'Discover' },
  { id: 'onboard', label: 'Onboard', title: 'Drive an EV 7 days free', sub: 'No bank. No contract.', group: 'Discover' },
  { id: 'trial', label: 'Use the trial', title: 'Your EV trial', sub: 'Drive, keep all fares, watch the extra cash add up.', group: 'Discover' },
  { id: 'buy', label: 'Buy now', title: 'Your EV offer', sub: 'Pay a little every day.', group: 'Get your EV' },
  { id: 'credit', label: 'Credit check', title: 'Financing check', sub: 'Your Grab record is your credit.', group: 'Get your EV' },
  { id: 'finance', label: 'Financing', title: 'Your offer', sub: 'Approved in minutes.', group: 'Get your EV' },
  { id: 'handover', label: 'EV handover', title: 'Your EV is ready', sub: 'Pick up and activate your EV wallet.', group: 'Get your EV' },
  { id: 'wallet', label: 'EV wallet', title: 'EV wallet', sub: 'Earnings, loan and charging in one place.', group: 'Drive and earn' },
  { id: 'charge', label: 'Charging', title: 'Charge your EV', sub: 'Pay from the wallet, discount applied automatically.', group: 'Drive and earn' },
  { id: 'rewards', label: 'EV rewards', title: 'EV rewards', sub: 'Drive more, earn more.', group: 'Drive and earn' },
  { id: 'invite', label: 'Invite a driver', title: 'Invite a driver', sub: 'You both get 50,000៛.', group: 'Drive and earn' },
]
const WALLET_STEP = 7

const SIDE: Record<string, [string, string]> = {
  attract: ['Make the gain concrete', 'The driver sees a number from his own trip, not a generic claim. 1,900៛ more per trip is about 370,000៛ a month at 195 trips. Barrier removed: awareness and trust.'],
  onboard: ['Free 7-day trial', 'A partner dealer lends an EV. Grab shares trip data with the driver\'s consent so the trial result can be checked against reality. Barrier removed: fear of the unknown.'],
  trial: ['Real extra earnings', 'Press "Drive trial day". Each day adds the extra income the driver kept. This total follows the driver into the offer and the credit check. Barrier removed: trust in the numbers.'],
  buy: ['One clear offer', 'The trial earnings above come from the previous step. A trade-in lowers the amount financed. The app blocks an offer where the payment exceeds the extra earnings. Barrier removed: purchase price and resale fear.'],
  credit: ['Earnings-based credit check', 'Grab earnings, rating and tenure replace the bank file. Trial trips are added to the trip count. Bank history is shown as "not used". Barrier removed: eligibility.'],
  finance: ['Daily repayment from earnings', 'The term you chose sets the daily payment. That same payment is taken from the EV wallet later. It pauses in low-earning weeks. Barrier removed: lump-sum payment risk.'],
  handover: ['Everything ready on day one', 'Contract, insurance and registration are done. Activating the wallet unlocks the drive screens and adds a 40,000៛ welcome charging credit. Linking UnifyCharge can be done now or later.'],
  wallet: ['The EV wallet (solution core)', 'Each day\'s earnings split into loan repayment (from your offer), a charging balance and savings. Simulate a few days. The charging balance pays for charging in the next step. Barrier removed: cash-flow shocks.'],
  charge: ['Wallet to UnifyCharge bridge', 'Without a link, the Grab discount cannot reach UnifyCharge and drivers pay full price. Link the account, then pay from the wallet balance. Grab funds the discount and settles with the operator.'],
  rewards: ['Rewards from real EV behaviour', 'Points come from days driven in the wallet and charging sessions paid through Grab. This gives Grab usage data and rewards drivers who keep the EV working.'],
  invite: ['Driver-to-driver referral', 'Drivers trust other drivers more than ads. Both get a bonus after the friend completes 14 days on an EV. Your earnings and savings from this demo are on the rewards screen.'],
}

type Tab = 'app' | 'plan'
type Session = { name: string; gross: number; disc: number }

export default function App() {
  const [tab, setTab] = useState<Tab>('app')
  const [toast, setToast] = useState('')

  // journey
  const [step, setStep] = usePersist('step', 0)
  const [maxStep, setMaxStep] = usePersist('maxStep', 0)
  const [unlockAll, setUnlockAll] = usePersist('unlockAll', false)
  // onboarding + trial
  const [dealer, setDealer] = usePersist('dealer', 'Toul Kork')
  const [consent, setConsent] = usePersist('consent', false)
  const [trialDay, setTrialDay] = usePersist('trialDay', 0)
  // buying
  const [plan, setPlan] = usePersist<'finance' | 'cash'>('plan', 'finance')
  const [term, setTerm] = usePersist('term', 48)
  const [creditOk, setCreditOk] = usePersist('creditOk', false)
  const [signed, setSigned] = usePersist('signed', false)
  // wallet
  const [walletActive, setWalletActive] = usePersist('walletActive', false)
  const [chargeShare, setChargeShare] = usePersist('chargeShare', 15)
  const [chargeBal, setChargeBal] = usePersist('chargeBal', 0)
  const [savings, setSavings] = usePersist('savings', 0)
  const [takeHome, setTakeHome] = usePersist('takeHome', 0)
  const [loanPaid, setLoanPaid] = usePersist('loanPaid', 0)
  const [daysDriven, setDaysDriven] = usePersist('daysDriven', 0)
  // charging
  const [linkStage, setLinkStage] = usePersist<'idle' | 'otp' | 'done'>('linkStage', 'idle')
  const [phone, setPhone] = usePersist('phone', '012 345 678')
  const [stationId, setStationId] = usePersist('stationId', 'A')
  const [kwh, setKwh] = usePersist('kwh', 12)
  const [sessions, setSessions] = usePersist<Session[]>('sessions', [])

  /* ---- derived (everything downstream reads these) ---- */
  const monthlyUsd = plan === 'finance' ? pmt(EV_PRICE - TRADE_IN, APR, term) : 0
  const loanTotal = monthlyUsd * term * RATE
  const dailyPay = (monthlyUsd * RATE) / WORK_DAYS
  const gainUsd = ENERGY_GAIN_USD + GRAB_BONUS_USD
  const netUsd = gainUsd - monthlyUsd
  const extraDay = (EV_FARE - GAS_FARE) * TRIPS_PER_DAY
  const trialEarned = extraDay * trialDay
  const keepDay = extraDay + (GRAB_BONUS_USD * RATE) / WORK_DAYS - dailyPay
  const linked = linkStage === 'done'
  const rebateTotal = sessions.reduce((a, s) => a + s.disc, 0)
  const points = daysDriven * 20 + sessions.length * 50 + Math.round(rebateTotal / 100)
  const st = STATIONS.find((s) => s.id === stationId) ?? STATIONS[0]
  const loanLeft = Math.max(0, loanTotal - loanPaid)

  const say = (m: string) => {
    setToast(m)
    window.setTimeout(() => setToast(''), 2800)
  }
  const go = (n: number) => {
    setStep(n)
    setMaxStep((m) => Math.max(m, n))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const next = () => go(Math.min(step + 1, STEPS.length - 1))
  const isOpen = (i: number) => unlockAll || i <= maxStep
  const reset = () => {
    Object.keys(localStorage).filter((k) => k.startsWith('gev:')).forEach((k) => localStorage.removeItem(k))
    window.location.reload()
  }

  /* ---- wallet actions ---- */
  const simulateDay = () => {
    const charge = (DAY_EARNINGS * chargeShare) / 100
    const save = DAY_EARNINGS * 0.03
    const loan = Math.min(dailyPay, loanLeft)
    setChargeBal((v) => v + charge)
    setSavings((v) => v + save)
    setLoanPaid((v) => v + loan)
    setTakeHome((v) => v + DAY_EARNINGS - charge - save - loan)
    setDaysDriven((d) => d + 1)
  }
  const activateWallet = () => {
    if (!walletActive) {
      setWalletActive(true)
      setChargeBal((v) => v + WELCOME_CREDIT)
      say(`EV wallet activated. ${khr(WELCOME_CREDIT)} welcome charging credit added.`)
    }
    next()
  }

  /* ---- charging calc ---- */
  const gross = st.type === 'SWAP' ? st.price : kwh * st.price
  const discOn = st.src === 'swap' || linked
  const disc = discOn ? gross * REBATE : 0
  const net = gross - disc
  const payCharge = () => {
    if (st.free === 0) return say('This station is full. Pick another.')
    if (chargeBal < net) return say('Not enough charging balance. Top up or simulate a day in the wallet.')
    setChargeBal((v) => v - net)
    setSessions((s) => [{ name: st.name, gross, disc }, ...s])
    say(disc ? `Paid ${khr(net)}. You saved ${khr(disc)}.` : `Paid ${khr(net)}. No Grab discount applied.`)
  }

  /* ---------- shared UnifyCharge link card ---------- */
  const linkCard = () =>
    !linked ? (
      <div className="card">
        <div className="alert">
          <b>Today's problem:</b> Grab has no link to UnifyCharge, so the Grab discount cannot be applied. Drivers pay the full tariff.
        </div>
        {linkStage === 'idle' && <button className="btn" onClick={() => setLinkStage('otp')}>Link my UnifyCharge account</button>}
        {linkStage === 'otp' && (
          <>
            <label>Phone number used in UnifyCharge</label>
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <button className="btn sm" onClick={() => { setLinkStage('done'); say('Linked. Grab discount is now active on UnifyCharge.') }}>Send code and link (demo)</button>
          </>
        )}
      </div>
    ) : (
      <div className="card">
        <div className="good" style={{ margin: 0 }}>
          UnifyCharge linked · {phone}. Grab discount of {REBATE * 100}% applies at UnifyCharge stations.
        </div>
      </div>
    )

  /* ---------- screens ---------- */
  const screens: Record<string, () => ReactElement> = {
    attract: () => (
      <>
        <div className="hero full">
          <small>Trip paid · you received</small>
          <div className="xl">10,000៛</div>
          <small>Drive an EV, get more money</small>
          <div className="xl">+1,900៛ more every trip</div>
        </div>
        <div className="two full">
          <div className="cmp">
            <small className="mut">Gas tuk-tuk</small>
            <div className="v">{khr(GAS_FARE)}</div>
            <small className="mut">you keep per trip</small>
          </div>
          <div className="cmp ev">
            <small className="pos">EV tuk-tuk</small>
            <div className="v pos">{khr(EV_FARE)}</div>
            <small className="mut">you keep per trip</small>
          </div>
        </div>
        <div className="info full">
          Drive an EV for 1 month and you keep <b>{khr((EV_FARE - GAS_FARE) * 195)}</b> more (at 195 trips).
        </div>
      </>
    ),
    onboard: () => (
      <>
        <div className="card">
          <h3>What you get</h3>
          <div className="chk"><span className="tick">✓</span>Free EV for 7 days</div>
          <div className="chk"><span className="tick">✓</span>Free charging during the trial</div>
          <div className="chk"><span className="tick">✓</span>Keep all fares you earn</div>
        </div>
        <div className="card">
          <h3>Pick up your EV</h3>
          {['Toul Kork', 'Chbar Ampov'].map((d, i) => (
            <button key={d} className={'opt ' + (dealer === d ? 'on' : '')} onClick={() => setDealer(d)}>
              <b>DEALER {i + 1} · {d}</b>
              <small>{i === 0 ? '2.1 km from you' : '4.6 km from you'} · pickup tomorrow 9:00</small>
            </button>
          ))}
          <label className="chk">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>I agree to share my trip data so Grab can check my savings. I can stop at any time.</span>
          </label>
        </div>
      </>
    ),
    trial: () => (
      <>
        <div className="hero">
          <small>Extra earned so far (day {trialDay} of 7)</small>
          <div className="xl">+{khr(trialEarned)}</div>
          <small>vs a gas tuk-tuk on the same trips</small>
        </div>
        <div className="card">
          <h3>Extra cash each day</h3>
          <div className="bars">
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className={i < trialDay ? 'on' : ''} style={{ height: i < trialDay ? 60 + ((i * 7) % 24) : 14 }}>
                <span>D{i + 1}</span>
              </div>
            ))}
          </div>
          <div className="row"><span>Trips so far</span><b>{trialDay * TRIPS_PER_DAY}</b></div>
          <div className="row"><span>Charging cost</span><b className="pos">Free</b></div>
          <button className="btn sm" disabled={trialDay >= 7} onClick={() => setTrialDay((d) => Math.min(7, d + 1))}>
            {trialDay >= 7 ? 'Trial complete' : trialDay === 0 ? 'Drive trial day 1' : `Drive trial day ${trialDay + 1}`}
          </button>
        </div>
        {trialDay >= 1 && <div className="good full">You kept {khr(extraDay)} more each day. Ready to see a price?</div>}
      </>
    ),
    buy: () => (
      <>
        {trialDay > 0 && (
          <div className="good full" style={{ margin: 0 }}>
            From your trial: you already kept <b>{khr(trialEarned)}</b> more in {trialDay} day{trialDay > 1 ? 's' : ''}.
          </div>
        )}
        <div className="card">
          <b>EV tuk-tuk · list {usd(LIST_PRICE)}</b>
          <div className="row"><span>Grab fleet price</span><b>{usd(EV_PRICE)}</b></div>
          <div className="row"><span>Trade-in of your old tuk-tuk</span><b className="pos">-{usd(TRADE_IN)}</b></div>
          <div className="row"><span>You finance</span><b>{usd(EV_PRICE - TRADE_IN)}</b></div>
          <hr style={{ border: 0, borderTop: '1px solid var(--line)' }} />
          <div className="row"><span>Extra earnings / month</span><b className="pos">+{usd(gainUsd)}</b></div>
          <div className="row"><span>Payment / month</span><b className="neg">-{usd(monthlyUsd)}</b></div>
          <div className="row"><span>Net in your pocket</span><span className={'big ' + (netUsd >= 0 ? 'pos' : 'neg')}>{usd(netUsd)}</span></div>
          {netUsd < 0 ? <div className="alert">The payment is higher than your extra earnings. Pick a longer term.</div> : <div className="info">You come out ahead every month.</div>}
        </div>
        <div className="card">
          <h3>How do you want to pay?</h3>
          <button className={'opt ' + (plan === 'finance' ? 'on' : '')} onClick={() => setPlan('finance')}>
            <b>Pay monthly ~{usd(pmt(EV_PRICE - TRADE_IN, APR, term))}/mo</b>
            <small>Taken as a small daily share of earnings. {Math.round(APR * 100)}% p.a.</small>
          </button>
          <button className={'opt ' + (plan === 'cash' ? 'on' : '')} onClick={() => setPlan('cash')}>
            <b>Pay all now {usd(EV_PRICE - TRADE_IN)}</b>
            <small>After trade-in credit</small>
          </button>
          {plan === 'finance' && (
            <>
              <label>Term</label>
              <div className="seg">
                {[36, 48, 60].map((t) => (
                  <button key={t} className={term === t ? 'on' : ''} onClick={() => setTerm(t)}>{t} mo</button>
                ))}
              </div>
            </>
          )}
        </div>
      </>
    ),
    credit: () => (
      <>
        <div className="card">
          <h3>Your Grab earnings, last 8 months</h3>
          <div className="bars">
            {[62, 70, 66, 78, 74, 85, 82, 90].map((h, i) => (
              <div key={i} className="on" style={{ height: h }}><span>M{i + 1}</span></div>
            ))}
          </div>
          <div className="row"><span>Months on Grab</span><b>8</b></div>
          <div className="row"><span>Rating</span><b>4.8 ★</b></div>
          <div className="row"><span>Trips completed</span><b>{(2310 + trialDay * TRIPS_PER_DAY).toLocaleString('en-US')}{trialDay > 0 ? ' (incl. trial)' : ''}</b></div>
          <div className="row"><span>Bank credit history</span><span className="pill mid">Not used</span></div>
        </div>
        <div className="card">
          <h3>Financing partner</h3>
          <div className="row"><span>Requested</span><b>{plan === 'finance' ? usd(EV_PRICE - TRADE_IN) + ' · ' + term + ' mo' : 'Cash purchase'}</b></div>
          <div className="row"><span>Partner lender</span><b>Bank / MFI (via Grab)</b></div>
          {creditOk ? <div className="good">Earnings check passed. Grab score 612 (Good).</div> : <div className="info">Give consent below to run the earnings check.</div>}
          <label className="chk">
            <input type="checkbox" checked={creditOk} onChange={(e) => setCreditOk(e.target.checked)} />
            <span>Share my Grab earnings with the lender to check my offer.</span>
          </label>
        </div>
      </>
    ),
    finance: () => (
      <>
        <div className="card" style={{ textAlign: 'center' }}>
          <div className="tick" style={{ width: 40, height: 40, fontSize: 22, margin: '0 auto 6px' }}>✓</div>
          <b style={{ fontSize: 20 }}>You're approved</b>
          <div className="mut" style={{ fontSize: 13 }}>Drive EV · Grab fleet · trade-in credit applied</div>
          <div className="good" style={{ marginTop: 12, textAlign: 'left' }}>
            After paying, you still keep <b>{keepDay >= 0 ? '+' : ''}{khr(keepDay)} a day</b> more than a gas tuk-tuk.
          </div>
        </div>
        <div className="card">
          <div className="row"><span>EV price</span><b>{usd(EV_PRICE)}</b></div>
          <div className="row"><span>Trade-in</span><b className="pos">-{usd(TRADE_IN)}</b></div>
          <div className="row"><span>Term</span><b>{plan === 'finance' ? term + ' months' : 'Paid in full'}</b></div>
          <div className="row"><span>Down payment</span><b>$0</b></div>
          <div className="row"><span>Daily payment</span><b>{khr(dailyPay)}</b></div>
          <label className="chk">
            <input type="checkbox" checked={signed} onChange={(e) => setSigned(e.target.checked)} />
            <span>I accept. Payments are taken from my EV wallet and pause in low-earning weeks.</span>
          </label>
        </div>
      </>
    ),
    handover: () => (
      <>
        <div className="hero">
          <small>Pick up</small>
          <div className="xl" style={{ fontSize: 26 }}>Tomorrow, 9:00</div>
          <small>DEALER · {dealer}</small>
        </div>
        <div className="card">
          <h3>Before you drive</h3>
          {[
            ['Contract signed', signed],
            ['Trade-in done', true],
            ['Insurance active', true],
            ['Registered on Grab', true],
            ['EV wallet activated', walletActive],
            ['UnifyCharge account linked (optional now)', linked],
          ].map(([t, ok]) => (
            <div className="chk" key={t as string}>
              <span className={'tick ' + (ok ? '' : 'todo')}>{ok ? '✓' : ''}</span>
              {t as string}
            </div>
          ))}
        </div>
        <div className="full">{linkCard()}</div>
      </>
    ),
    wallet: () => (
      <>
        <div className="hero">
          <small>Charging balance + savings</small>
          <div className="xl">{khr(chargeBal + savings)}</div>
          <small>Take-home so far: {khr(takeHome)}</small>
        </div>
        <div className="card">
          <h3>Where each day's earnings go</h3>
          <div className="row"><span>Loan repayment (from your offer)</span><b>{plan === 'finance' ? khr(dailyPay) + ' / day' : 'None'}</b></div>
          <div className="row"><span>Charging balance</span><b>{chargeShare}%</b></div>
          <div className="row"><span>Savings</span><b>3%</b></div>
          <label>Charging share of earnings: <b>{chargeShare}%</b></label>
          <input type="range" min={5} max={25} value={chargeShare} onChange={(e) => setChargeShare(+e.target.value)} />
          <button className="btn sm" onClick={simulateDay}>Simulate a day of trips ({khr(DAY_EARNINGS)})</button>
        </div>
        <div className="card full">
          <h3>Balances</h3>
          <div className="row"><span>⚡ Charging balance</span><b>{khr(chargeBal)}</b></div>
          <div className="row"><span>🐖 Savings</span><b>{khr(savings)}</b></div>
          <div className="row"><span>🏦 Loan left</span><b>{plan === 'finance' ? khr(loanLeft) : 'None'}</b></div>
          {plan === 'finance' && <div className="bar"><i style={{ width: Math.min(100, (loanPaid / loanTotal) * 100) + '%' }} /></div>}
          <div className="row mut" style={{ fontSize: 12 }}><span>Days driven: {daysDriven}</span><span>Repaid {khr(loanPaid)}</span></div>
        </div>
      </>
    ),
    charge: () => (
      <>
        <div className="full">{linkCard()}</div>
        <div className="card">
          <h3>Stations near you</h3>
          <svg className="map" viewBox="0 0 340 250">
            <path d="M0 140 C80 110 160 160 340 100" stroke="#fff" strokeWidth="10" fill="none" />
            <path d="M150 0 L170 250" stroke="#fff" strokeWidth="8" fill="none" />
            {STATIONS.map((s) => (
              <g key={s.id} onClick={() => setStationId(s.id)} style={{ cursor: 'pointer' }}>
                <circle cx={s.x} cy={s.y} r={stationId === s.id ? 16 : 13} fill={s.free > 0 ? '#00b14f' : '#9aa5a0'} stroke={stationId === s.id ? '#1c2420' : 'none'} strokeWidth="2" />
                <text x={s.x} y={s.y + 4} textAnchor="middle" fontSize="12" fill="#fff" fontWeight="700">{s.id}</text>
              </g>
            ))}
            <circle cx="150" cy="105" r="9" fill="#1c6fd6" stroke="#fff" strokeWidth="3" />
            <text x="164" y="94" fontSize="11" fill="#1c6fd6" fontWeight="700">You</text>
          </svg>
          {STATIONS.map((s) => (
            <button key={s.id} className={'opt ' + (stationId === s.id ? 'on' : '')} onClick={() => setStationId(s.id)} style={{ marginTop: 8 }}>
              <b>{s.id} · {s.name}</b>
              <small>
                {s.type === 'SWAP' ? 'Battery swap' : s.type + ' charging'} · {s.dist} km · {s.free > 0 ? s.free + ' free' : 'full'} ·{' '}
                {s.type === 'SWAP' ? khr(s.price) + '/swap' : khr(s.price) + '/kWh'}
              </small>
            </button>
          ))}
        </div>
        <div>
          <div className="card">
            <h3>Pay from EV wallet</h3>
            <b>{st.name}</b>
            {st.type !== 'SWAP' && (
              <>
                <label>Energy to add: <b>{kwh} kWh</b> (about {Math.round(kwh * 11)} km)</label>
                <input type="range" min={5} max={30} value={kwh} onChange={(e) => setKwh(+e.target.value)} />
              </>
            )}
            <div className="row"><span>Station price</span><b>{khr(gross)}</b></div>
            <div className="row"><span>Grab discount</span><b className={discOn ? 'pos' : 'neg'}>{discOn ? '-' + khr(disc) : 'Link account to unlock'}</b></div>
            <div className="row"><span>You pay</span><span className="big">{khr(net)}</span></div>
            <div className="row mut" style={{ fontSize: 12 }}><span>Charging balance</span><span>{khr(chargeBal)}</span></div>
            <button className="btn sm" onClick={payCharge}>Pay and start</button>
            {chargeBal < net && (
              <button className="btn alt sm" onClick={() => { setChargeBal((v) => v + 50000); say('Added 50,000៛ from earnings.') }}>
                Top up 50,000៛ from earnings
              </button>
            )}
          </div>
          {sessions.length > 0 && (
            <div className="card" style={{ marginTop: 14 }}>
              <h3>Recent sessions · saved {khr(rebateTotal)}</h3>
              {sessions.slice(0, 4).map((s, i) => (
                <div className="row" key={i}><span>{s.name}</span><b>{khr(s.gross - s.disc)}</b></div>
              ))}
            </div>
          )}
        </div>
      </>
    ),
    rewards: () => {
      const monthly = Math.min(daysDriven, WORK_DAYS)
      return (
        <>
          <div className="hero">
            <small>Your EV points</small>
            <div className="xl">{points}</div>
            <small>{daysDriven} days driven · {sessions.length} charging sessions</small>
          </div>
          <div className="card">
            <h3>Milestone bonus</h3>
            <div className="row"><span>Drive 26 EV days this month</span><b>{monthly}/26</b></div>
            <div className="bar"><i style={{ width: (monthly / 26) * 100 + '%' }} /></div>
            <div className="row" style={{ marginTop: 8 }}><span>Bonus when reached</span><b className="pos">{usd(GRAB_BONUS_USD)}</b></div>
            <div className="row"><span>Driver tier</span><span className={'pill ' + (points >= 200 ? 'ok' : 'mid')}>{points >= 200 ? 'EV Gold' : 'EV Starter'}</span></div>
            <div className="mut" style={{ fontSize: 12 }}>Gold at 200 points: priority swap slots and bonus incentives.</div>
          </div>
          <div className="card full">
            <h3>Your EV results so far</h3>
            <div className="row"><span>Extra earned in trial</span><b className="pos">{khr(trialEarned)}</b></div>
            <div className="row"><span>Extra vs gas ({daysDriven} wallet days)</span><b className="pos">{khr(extraDay * daysDriven)}</b></div>
            <div className="row"><span>Charging discounts</span><b className="pos">{khr(rebateTotal)}</b></div>
            <div className="row"><span>Loan repaid</span><b>{khr(loanPaid)}</b></div>
            {daysDriven === 0 && <div className="info">Open EV wallet and simulate a day to fill this in.</div>}
          </div>
        </>
      )
    },
    invite: () => (
      <>
        <div className="card">
          <h3>Your invite code</h3>
          <div className="code">SOKHA-EV</div>
          <div className="chk"><span className="tick">1</span>Share your code on Telegram</div>
          <div className="chk"><span className="tick">2</span>Friend tries an EV free for 7 days</div>
          <div className="chk"><span className="tick">3</span>After 14 days on an EV, you both get 50,000៛</div>
        </div>
        <div className="card">
          <h3>Your referral earnings</h3>
          <div className="row"><span>Friends invited</span><b>2</b></div>
          <div className="row"><span>Earned from referrals</span><b className="pos">{khr(50000)}</b></div>
          <div className="row"><span>EV points</span><b>{points}</b></div>
          <button className="btn alt sm" onClick={() => go(0)}>Back to the start</button>
        </div>
      </>
    ),
  }

  /* ---------- CTA per step ---------- */
  const cta: Record<string, { label: string; ok: boolean; hint: string; action?: () => void }> = {
    attract: { label: 'Try EV free · 7 days', ok: true, hint: 'No contract. Back to trips anytime.' },
    onboard: { label: 'Book free trial', ok: consent, hint: consent ? 'Bring your ID and driving licence.' : 'Tick the data consent to continue.' },
    trial: { label: 'See EV price', ok: trialDay >= 1, hint: trialDay >= 1 ? `${7 - trialDay} trial days left. You can continue now or keep driving.` : 'Drive at least one trial day first.' },
    buy: { label: 'Apply for financing', ok: netUsd >= 0, hint: netUsd >= 0 ? 'We run an earnings check. No bank file needed.' : 'Choose a longer term to continue.' },
    credit: { label: 'Check my offer', ok: creditOk, hint: creditOk ? 'Does not affect your bank credit record.' : 'Give consent to run the check.' },
    finance: { label: 'Accept and sign', ok: signed, hint: signed ? 'Payments come from your Grab wallet.' : 'Accept the terms to sign.' },
    handover: { label: walletActive ? 'Open EV wallet' : 'Activate EV wallet', ok: true, hint: 'Unlocks the drive screens and adds a welcome charging credit.', action: activateWallet },
    wallet: { label: 'Find charging', ok: true, hint: 'The charging balance pays at the next step.' },
    charge: { label: 'See my rewards', ok: true, hint: 'Linked charging earns discounts and points.' },
    rewards: { label: 'Invite a driver friend', ok: true, hint: 'Share and earn.' },
    invite: { label: 'Share on Telegram', ok: true, hint: 'End of flow.', action: () => say('Demo: Telegram share sheet would open with SOKHA-EV.') },
  }

  const cur = STEPS[step]
  const c = cta[cur.id]
  const [sideTitle, sideBody] = SIDE[cur.id]
  const groups = [...new Set(STEPS.map((s) => s.group))]
  const showStrip = walletActive && step >= WALLET_STEP

  return (
    <>
      <header>
        <h1>Grab Cambodia · EV Driver Adoption</h1>
        <span className="tag">Concept to visualize the solution. Not a production system.</span>
        <div className="tabs">
          <button className={tab === 'app' ? 'on' : ''} onClick={() => setTab('app')}>Driver journey</button>
          <button className={tab === 'plan' ? 'on' : ''} onClick={() => setTab('plan')}>Wallet and UnifyCharge plan</button>
        </div>
      </header>
      <div className="note">
        All numbers are illustrative assumptions (1 USD = 4,000 KHR; AC cap 1,050៛/kWh, DC cap 1,350៛/kWh). The 15% charging rebate, the EV bonus and the swap price are made up. A UnifyCharge integration is a design target. API access and terms are not confirmed.
      </div>

      {tab === 'app' ? (
        <div className="shell">
          <nav className="stepnav" aria-label="Journey steps">
            {groups.map((g) => (
              <div key={g} style={{ display: 'contents' }}>
                <h4>{g}</h4>
                {STEPS.map((s, i) =>
                  s.group === g ? (
                    <button
                      key={s.id}
                      disabled={!isOpen(i)}
                      className={i === step ? 'on' : i < maxStep ? 'done' : ''}
                      onClick={() => go(i)}
                    >
                      <span className="n">{i < maxStep && i !== step ? '✓' : i + 1}</span>
                      {s.label}
                      {!isOpen(i) && <span style={{ marginLeft: 'auto' }}>🔒</span>}
                    </button>
                  ) : null,
                )}
              </div>
            ))}
            <div className="tools">
              <button onClick={() => setUnlockAll((v) => !v)}>{unlockAll ? '🔓 Steps unlocked (click to lock)' : '🔓 Demo: unlock all steps'}</button>
              <button onClick={reset}>↺ Reset demo</button>
            </div>
          </nav>

          <section className="main">
            <div className="crumb">
              <div>
                <div className="k">Step {step + 1} of {STEPS.length} · {cur.group}</div>
                <h2>{cur.title}</h2>
                <p>{cur.sub}</p>
              </div>
            </div>
            <div className="prog"><i style={{ width: ((step + 1) / STEPS.length) * 100 + '%' }} /></div>

            {showStrip && (
              <div className="strip">
                <div><small>⚡ Charging balance</small><b>{khr(chargeBal)}</b></div>
                <div><small>🏦 Loan left</small><b>{plan === 'finance' ? khr(loanLeft) : 'None'}</b></div>
                <div><small>💚 Saved on charging</small><b>{khr(rebateTotal)}</b></div>
                <div><small>⭐ EV points</small><b>{points}</b></div>
              </div>
            )}

            <div className="content" key={cur.id}>{screens[cur.id]()}</div>

            <div className="actionbar">
              <button className="btn ghost" disabled={step === 0} onClick={() => go(step - 1)}>← Back</button>
              <span className="hint">{c.hint}</span>
              <button className="btn" disabled={!c.ok} onClick={() => (c.action ? c.action() : next())}>
                {c.label}
              </button>
            </div>
          </section>

          <aside className="why">
            <div className="card">
              <h2>{sideTitle}</h2>
              <p>{sideBody}</p>
            </div>
          </aside>
        </div>
      ) : (
        <div className="shell single">
          <div>
            <div className="panel">
              <h3>Proposed solution: Grab EV Wallet as the bridge to UnifyCharge</h3>
              <div className="arch">
                <div><b>1. Grab Driver app</b>Earnings, financing, EV wallet, charging map and rewards in one place.</div>
                <div><b>2. EV Wallet (Grab)</b>Splits earnings into loan repayment, a charging balance and savings. Pays for charging and holds the rebate.</div>
                <div><b>3. Bridge layer</b>Links the driver to a UnifyCharge account, tags sessions as "Grab", and settles the discount between Grab and the operator.</div>
                <div><b>4. UnifyCharge</b>National public charging app with EDC, EAC and MME. Stations, availability and payment in KHR / KHQR.</div>
                <div><b>5. Swap partners</b>ONiON and others for 2W and 3W. A direct deal means the discount applies without extra approval.</div>
                <div><b>6. Lender and OEM</b>Receive daily repayment through the wallet. Telematics and usage data flow back to Grab.</div>
              </div>
            </div>
            <div className="panel">
              <h3>Phased integration (what works without a Grab to UnifyCharge API)</h3>
              <div className="tablewrap">
                <table>
                  <tbody>
                    <tr><th>Phase</th><th>How the discount reaches the driver</th><th>Needs from UnifyCharge</th></tr>
                    <tr><td>1. Works today</td><td>Driver links the account in the Grab app (phone number match). Driver pays at the station with UnifyCharge. Grab credits a 15% rebate to the EV wallet after matching the e-invoice or KHQR receipt.</td><td>Nothing technical. Driver consent and a receipt format.</td></tr>
                    <tr><td>2. Partner agreement</td><td>Grab becomes a merchant or partner. Sessions started from the Grab app carry a promo code. Grab and the operator settle monthly.</td><td>Commercial agreement, promo code or voucher support.</td></tr>
                    <tr><td>3. Full API</td><td>Live availability and price in the Grab map. Start and pay a session from the wallet. Discount applied at the charger, no approval step.</td><td>Partner API, session webhooks, station data.</td></tr>
                  </tbody>
                </table>
              </div>
              <p>Phase 1 is what the prototype shows as "Link my UnifyCharge account". It fixes the discount problem without waiting for an integration.</p>
            </div>
            <div className="panel">
              <h3>Check before presenting this as available</h3>
              <div className="tablewrap">
                <table>
                  <tbody>
                    <tr><th>Question</th><th>Why it matters</th></tr>
                    <tr><td>Does UnifyCharge offer a partner API or promo codes?</td><td>Decides whether phase 2 or 3 is possible.</td></tr>
                    <tr><td>Do its stations support electric tuk-tuks and motorcycles?</td><td>Public stations are built for cars (CCS2, GB/T). 2W and 3W drivers may need swap partners.</td></tr>
                    <tr><td>Can the receipt or invoice be matched to a driver account?</td><td>Phase 1 depends on it.</td></tr>
                    <tr><td>Who funds the 15% discount?</td><td>Grab, the operator or the OEM. This sets the cost per converted driver.</td></tr>
                    <tr><td>Loan collection through the wallet</td><td>Needs lender and National Bank of Cambodia rules checked.</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </>
  )
}
