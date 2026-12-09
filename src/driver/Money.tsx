import { useState } from 'react'
import type { Nav, PledgeState, Route, Wallets } from './types'
import { riel } from './types'
import { DateStrip, HelpAi, Icon, ListRow, Segmented, TopBar } from './shell'
import { Banner } from './offers'
import { offerById } from './offerData'
import EVCompare, { EVTripHint } from './EVCompare'
import type { DoneTrip } from './rides'

/* ---------- Earnings ---------- */
export function Earnings({ nav, kept, count }: { nav: Nav; kept: number; count: number }) {
  return (
    <>
      <TopBar
        title="Earnings"
        onBack={() => nav.reset('home')}
        right={
          <>
            <button className="d-iconbtn" aria-label="Refresh">
              <Icon name="refresh" size={20} />
            </button>
            <HelpAi />
          </>
        }
      />
      <div className="d-body">
        <div className="d-hscroll">
          <div className="d-card d-stat">
            <span className="d-muted">Today's earnings</span>
            <b className="d-big">{riel(kept)}</b>
            <button className="d-link" onClick={() => nav.push('history')}>
              View details
            </button>
          </div>
          <div className="d-card d-stat">
            <span className="d-muted">Incentive earnings</span>
            <b className="d-big">៛0</b>
            <button className="d-link" onClick={() => nav.push('incentives')}>
              View details
            </button>
          </div>
        </div>
        <div className="d-group">
          <ListRow title="Completed jobs" sub={`${count} jobs`} onClick={() => nav.push('history')} />
        </div>
        <p className="d-hint">EV drivers spend less per trip on energy.</p>
        <Banner offer={offerById('charge')} onOpen={nav.offer} />
      </div>
    </>
  )
}

const WEEK = [
  { d: 'Wed', n: 3 },
  { d: 'Thu', n: 4 },
  { d: 'Fri', n: 5 },
  { d: 'Sat', n: 6 },
  { d: 'Sun', n: 7 },
  { d: 'Today', n: 8 },
]

export function History({ nav, trips }: { nav: Nav; trips: DoneTrip[] }) {
  const kept = trips.reduce((s, t) => s + t.amt, 0)
  const [tab, setTab] = useState('Daily')
  const [day, setDay] = useState(8)
  const today = day === 8
  return (
    <>
      <TopBar title="History" onBack={nav.pop} right={<HelpAi />} />
      <div className="d-body">
        <Segmented items={['Daily', 'Weekly']} value={tab} onChange={setTab} />
        {tab === 'Daily' && <DateStrip days={WEEK} selected={day} onSelect={setDay} />}
        <div className="d-card">
          <span className="d-muted">Total earnings</span>
          <b className="d-big">{tab === 'Weekly' || today ? riel(kept) : '៛0'}</b>
          {(tab === 'Weekly' || today) && (
            <>
              <EVCompare kept={kept} trips={trips.length} title={tab === 'Weekly' ? 'With an EV this week' : 'With an EV today'} />
              <button className="d-trybtn" onClick={() => nav.push('tryev')}>
                <Icon name="bolt" size={18} /> Try out EV
              </button>
            </>
          )}
        </div>
        {today || tab === 'Weekly' ? (
          <>
            <h3 className="d-h3">Today · {trips.length} completed</h3>
            <div className="d-group">
              {trips.map((t) => (
                <Trip key={t.time + t.place} {...t} />
              ))}
            </div>
          </>
        ) : (
          <p className="d-empty">No jobs on this day.</p>
        )}
      </div>
    </>
  )
}

function Trip({ time, place, amt, tags }: { time: string; place: string; amt: number; tags: string[] }) {
  return (
    <button className="d-row d-trip">
      <span className="d-row-txt">
        <span className="d-row-sub">{time}</span>
        <span className="d-row-title">{place}</span>
        <span className="d-tags">
          {tags.map((t) => (
            <i key={t} className={t === 'Promo' ? 'amber' : ''}>
              {t}
            </i>
          ))}
        </span>
      </span>
      <span className="d-trip-amt">
        <b>{riel(amt)}</b>
        <EVTripHint />
      </span>
      <span className="d-chev">
        <Icon name="chevron" size={18} />
      </span>
    </button>
  )
}

/* ---------- Incentives ---------- */
export function Incentives({ nav }: { nav: Nav }) {
  const [tab, setTab] = useState('Today')
  return (
    <>
      <TopBar title="Incentives" right={<HelpAi />} />
      <div className="d-body">
        <Segmented items={['Today', 'Upcoming', 'Ended']} value={tab} onChange={setTab} />
        {tab === 'Ended' ? (
          <>
            <Bonus dates="20 – 25 Apr" hours="12:00 AM – 12:00 AM" text="Complete trips to earn a bonus on top of your fares." amt={40000} />
            <Bonus dates="9 – 15 Apr" hours="4:00 PM – 6:59 PM" text="Peak-hour bonus for evening trips." amt={100000} />
          </>
        ) : (
          <div className="d-empty-state">
            <svg width="96" height="60" viewBox="0 0 96 60" aria-hidden>
              <path d="M10 44h76v-8l-10-4-10-12H34L22 32l-12 4z" fill="none" stroke="#9AA79F" strokeWidth="2.5" strokeLinejoin="round" />
              <circle cx="28" cy="46" r="6" fill="#fff" stroke="#9AA79F" strokeWidth="2.5" />
              <circle cx="68" cy="46" r="6" fill="#fff" stroke="#9AA79F" strokeWidth="2.5" />
              <text x="74" y="16" fontSize="12" fill="#9AA79F" fontWeight="700">z z</text>
            </svg>
            <p>{tab === 'Today' ? 'No incentives available today.' : 'No upcoming incentives yet.'}</p>
            <p className="d-hint">Want to earn more? Try an EV for a day.</p>
            <Banner offer={offerById('rent')} onOpen={nav.offer} />
          </div>
        )}
      </div>
    </>
  )
}

function Bonus({ dates, hours, text, amt }: { dates: string; hours: string; text: string; amt: number }) {
  return (
    <div className="d-card d-bonus">
      <div className="d-bonus-h">
        <span>{dates}</span>
        <span className="d-pill grey">Ended</span>
      </div>
      <span className="d-muted">{hours}</span>
      <p>🎉 {text}</p>
      <div className="d-bonus-f">
        <span className="d-muted">Bonus earned</span>
        <b>{riel(amt)}</b>
      </div>
    </div>
  )
}

/* ---------- Wallet ---------- */
export function Wallet({ nav, w, pledge }: { nav: Nav; w: Wallets; pledge: PledgeState }) {
  const pledgeSub =
    pledge.stage === 1
      ? 'Priority now, EV with $0 down later'
      : pledge.stage === 2
        ? `Pledge active · pot $${pledge.pot.toFixed(2)}`
        : pledge.approved
          ? 'EV approved'
          : 'Loan paid off · get your EV'
  return (
    <>
      <TopBar title="Wallet" right={<HelpAi />} />
      <div className="d-body">
        <div className="d-group">
          <ListRow icon="wallet" tone="grey" title="Credit Wallet" sub={riel(w.credit)} onClick={() => nav.push('credit')} />
          <ListRow icon="wallet" tone="green" title="Cash Wallet" sub={riel(w.cash)} onClick={() => nav.push('cash')} />
        </div>
        <h3 className="d-h3">Grow</h3>
        <div className="d-group">
          <ListRow
            icon="leaf"
            tone="ev"
            title={
              <>
                EV Pledge {pledge.stage === 1 && <span className="d-pill">New</span>}
              </>
            }
            sub={pledgeSub}
            onClick={() => nav.push('pledge')}
          />
        </div>
        <Banner offer={offerById('loan')} onOpen={nav.offer} />
      </div>
    </>
  )
}

function WalletDetail({
  nav,
  title,
  label,
  amount,
  tone,
  rows,
}: {
  nav: Nav
  title: string
  label: string
  amount: number
  tone: 'grey' | 'green'
  rows: { icon: string; title: string; to: Route }[]
}) {
  return (
    <>
      <TopBar title={title} onBack={nav.pop} />
      <div className="d-body">
        <div className="d-card d-balance">
          <span className={'d-bal-ico ' + tone}>
            <Icon name="wallet" size={28} />
          </span>
          <span className="d-muted">{label}</span>
          <b className="d-big green">{riel(amount)}</b>
        </div>
        <div className="d-group">
          {rows.map((r) => (
            <ListRow key={r.title} icon={r.icon} title={r.title} onClick={() => nav.push(r.to)} />
          ))}
        </div>
      </div>
    </>
  )
}

export function CreditWallet({ nav, w }: { nav: Nav; w: Wallets }) {
  return (
    <WalletDetail
      nav={nav}
      title="Credit Wallet"
      label="Credit balance"
      amount={w.credit}
      tone="grey"
      rows={[
        { icon: 'plus', title: 'Top up from Cash Wallet', to: 'topup' },
        { icon: 'bank', title: 'Top up with other methods', to: 'topup' },
        { icon: 'history', title: 'Transaction history', to: 'txns' },
      ]}
    />
  )
}

export function CashWallet({ nav, w }: { nav: Nav; w: Wallets }) {
  return (
    <WalletDetail
      nav={nav}
      title="Cash Wallet"
      label="Cash balance"
      amount={w.cash}
      tone="green"
      rows={[
        { icon: 'out', title: 'Cash out', to: 'cashout' },
        { icon: 'history', title: 'Transaction history', to: 'txns' },
      ]}
    />
  )
}

export function Transfer({
  nav,
  w,
  mode,
  onDone,
}: {
  nav: Nav
  w: Wallets
  mode: 'cashout' | 'topup'
  onDone: (amt: number) => void
}) {
  const [amt, setAmt] = useState('')
  const [done, setDone] = useState(false)
  const n = Number(amt.replace(/[^0-9]/g, ''))
  const valid = n > 0 && n <= w.cash
  const to = mode === 'cashout' ? { name: 'Bank account', sub: '****6608', icon: 'bank' } : { name: 'Credit Wallet', sub: riel(w.credit), icon: 'wallet' }

  return (
    <>
      <TopBar title={mode === 'cashout' ? 'Cash out' : 'Top up'} onBack={nav.pop} />
      <div className="d-body">
        <div className="d-card d-xfer">
          <div>
            <span className="d-muted">From</span>
            <span className="d-bal-ico green sm">
              <Icon name="wallet" size={18} />
            </span>
            <b>Cash Wallet</b>
            <span className="d-muted">{riel(w.cash)}</span>
          </div>
          <span className="d-arrow">→</span>
          <div>
            <span className="d-muted">To</span>
            <span className="d-bal-ico grey sm">
              <Icon name={to.icon} size={18} />
            </span>
            <b>{to.name}</b>
            <span className="d-muted">{to.sub}</span>
          </div>
        </div>

        {done ? (
          <div className="d-card d-ok">
            <b>✓ {mode === 'cashout' ? 'Cash out requested' : 'Top up successful'}</b>
            <span className="d-muted">{riel(n)} moved.</span>
          </div>
        ) : (
          <>
            <label className="d-field">
              <span className="d-muted">Amount (៛)</span>
              <input inputMode="numeric" placeholder="0" value={amt} onChange={(e) => setAmt(e.target.value)} />
            </label>
            <div className="d-chips">
              {[10000, 20000, 50000].map((v) => (
                <button key={v} onClick={() => setAmt(String(v))} disabled={v > w.cash}>
                  {riel(v)}
                </button>
              ))}
            </div>
            {n > w.cash && <p className="d-err">Amount is more than your Cash Wallet balance.</p>}
            <button
              className="d-btn"
              disabled={!valid}
              onClick={() => {
                onDone(n)
                setDone(true)
              }}
            >
              {mode === 'cashout' ? 'Cash out' : 'Top up'}
            </button>
          </>
        )}
      </div>
    </>
  )
}

export function Txns({ nav }: { nav: Nav }) {
  const items = [
    ['Credit top-up', '8 May · 09:12', '+៛20,000'],
    ['Trip earnings', '8 May · 11:19', '+៛2,921'],
    ['Trip earnings', '8 May · 10:57', '+៛2,921'],
    ['Commission', '7 May · 18:40', '-៛1,200'],
    ['Credit top-up', '5 May · 08:03', '+៛10,000'],
  ]
  return (
    <>
      <TopBar title="Transaction history" onBack={nav.pop} />
      <div className="d-body">
        <div className="d-group">
          {items.map(([t, d, a], i) => (
            <div key={i} className="d-row static">
              <span className="d-row-txt">
                <span className="d-row-title">{t}</span>
                <span className="d-row-sub">{d}</span>
              </span>
              <b className={a.startsWith('+') ? 'green' : ''}>{a}</b>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
