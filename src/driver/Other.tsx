import { LangSwitch, T } from '../i18n'
import { useState } from 'react'
import type { Nav } from './types'
import type { Vehicle } from './vehicle'
import { DateStrip, HelpAi, Icon, ListRow, Segmented, TopBar } from './shell'
import type { Mode, OfferId } from './types'
import { riel } from './types'
import type { ChargeState } from './chargeData'
import { UC_PHONE_MASKED, bestDiscount } from './chargeData'
import { useRules } from './partner/ucnet'
import type { VehicleType } from './partner/network'
import { vehicleTypeOf } from './partner/network'
import { UnlinkSheet } from './Charging'

/* ---------- Inbox ---------- */
export function Inbox({
  nav,
  leadSaved,
  charge,
}: {
  nav: Nav
  leadSaved: boolean
  charge?: ChargeState // set = EV driver
}) {
  const [tab, setTab] = useState('All')
  const ev = !!charge
  const saves = (charge?.sessions ?? []).filter((s) => s.saved > 0).slice(0, 3)
  const best = bestDiscount(useRules())
  const msgs = [
    ['Credit Topup Successful', 'You have successfully topped up your Credit Wallet.', '05 May'],
    ['Credit Topup Successful', 'You have successfully topped up your Credit Wallet.', '05 May'],
    ['Safety reminder', 'Rainy season: slow down and check your brakes.', '03 May'],
    ['Credit Topup Successful', 'You have successfully topped up your Credit Wallet.', '03 May'],
    ['Credit Topup Successful', 'You have successfully topped up your Credit Wallet.', '02 May'],
  ]
  return (
    <>
      <TopBar
        title="Inbox"
        right={
          <>
            <button className="d-chatbtn">
              <Icon name="chat" size={18} /> <T>Chats</T> <i className="d-badge">2</i>
            </button>
            <button className="d-iconbtn ai" aria-label="Assistant">
              <Icon name="sparkle" />
            </button>
          </>
        }
      />
      <div className="d-body">
        <label className="d-search">
          <Icon name="search" size={18} />
          <input placeholder="Search" />
        </label>
        <Segmented items={['All', 'Promos', 'Updates (9+)']} value={tab} onChange={setTab} />
        <div className="d-msgs">
          {ev && tab !== 'Promos' && (
            <>
              {saves.map((last, i) => (
                <button key={last.id} className="d-msg" onClick={() => nav.push('charging')}>
                  <span className="d-msg-ico ev">
                    <Icon name="bolt" size={16} />
                  </span>
                  <span className="d-row-txt">
                    <span className="d-row-title"><T>You saved</T> <T>{riel(last.saved)}</T> <T>on charging</T></span>
                    <span className="d-row-sub">
                      <T>{last.place}</T> · <T>{last.kwh.toFixed(1)}</T> <T>kWh at the Grab partner price</T>
                    </span>
                  </span>
                  <span className="d-msg-date"><T>{i === 0 ? 'Now' : 'Today'}</T></span>
                </button>
              ))}
              <button className={'d-msg' + (charge!.linked ? '' : ' unread')} onClick={() => nav.push('charging')}>
                <span className="d-msg-ico ev">
                  <Icon name="link" size={16} />
                </span>
                <span className="d-row-txt">
                  <span className="d-row-title"><T>{charge!.linked ? 'UnifyCharge linked ✓' : 'Link UnifyCharge for Grab partner prices'}</T></span>
                  <span className="d-row-sub">
                    {charge!.linked ? <T>Grab price is on at every Grab partner station.</T> : <><T>Up to</T> {best}% <T>off at Grab partner stations.</T></>}
                  </span>
                </span>
                <span className="d-msg-date"><T>Today</T></span>
              </button>
              <button className="d-msg" onClick={() => nav.push('evwelcome')}>
                <span className="d-msg-ico ev">
                  <Icon name="shield" size={16} />
                </span>
                <span className="d-row-txt">
                  <span className="d-row-title"><T>Welcome to Grab EV</T></span>
                  <span className="d-row-sub"><T>Your EV is approved. Warranty and 24/7 help are on.</T></span>
                </span>
                <span className="d-msg-date"><T>Today</T></span>
              </button>
            </>
          )}
          {!ev && leadSaved && tab !== 'Promos' && (
            <button className="d-msg" onClick={() => nav.push('tryev')}>
              <span className="d-msg-ico ev">
                <Icon name="bolt" size={16} />
              </span>
              <span className="d-row-txt">
                <span className="d-row-title"><T>EV interest received</T></span>
                <span className="d-row-sub"><T>Thanks! Our EV team will call you within 2 days.</T></span>
              </span>
              <span className="d-msg-date"><T>Now</T></span>
            </button>
          )}
          {!ev && tab !== 'Updates (9+)' && (
            <button className="d-msg" onClick={() => nav.offer('trade')}>
              <span className="d-msg-ico ev">
                <Icon name="car" size={16} />
              </span>
              <span className="d-row-txt">
                <span className="d-row-title"><T>📌 Swap your LPG tuk-tuk for an EV</T></span>
                <span className="d-row-sub"><T>Trade-in with Grab: $0 down. Get a free value check.</T></span>
              </span>
              <span className="d-msg-date"><T>Pinned</T></span>
            </button>
          )}
          {tab === 'Promos' ? null : (
            msgs.map(([t, s, d], i) => (
              <div key={i} className="d-msg">
                <span className="d-msg-ico">
                  <Icon name={t.startsWith('Safety') ? 'shield' : 'wallet'} size={16} />
                </span>
                <span className="d-row-txt">
                  <span className="d-row-title"><T>{t}</T></span>
                  <span className="d-row-sub"><T>{s}</T></span>
                </span>
                <span className="d-msg-date"><T>{d}</T></span>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  )
}

/* ---------- Hourly bookings ---------- */
const DAYS = [
  { d: 'Today', n: 8 },
  { d: 'Mon', n: 9 },
  { d: 'Tue', n: 10 },
  { d: 'Wed', n: 11 },
  { d: 'Thu', n: 12 },
  { d: 'Fri', n: 13 },
  { d: 'Sat', n: 14 },
]
const SLOTS = [
  ['16:00 – 17:00', '៛8,000'],
  ['17:00 – 18:00', '៛8,000'],
  ['18:00 – 19:00', '៛5,000'],
]

export function Bookings({ nav }: { nav: Nav }) {
  const [view, setView] = useState<'slots' | 'mine'>('slots')
  const [kind, setKind] = useState('Hourly guarantee')
  const [day, setDay] = useState(8)
  const [booked, setBooked] = useState<string[]>([])
  const toggle = (k: string) => setBooked((b) => (b.includes(k) ? b.filter((x) => x !== k) : [...b, k]))

  return (
    <div className="d-col">
      <TopBar
        title={view === 'slots' ? 'Book guaranteed earnings' : 'My bookings'}
        onBack={() => nav.reset('home')}
        right={
          <button className="d-iconbtn ai" aria-label="Assistant">
            <Icon name="sparkle" />
          </button>
        }
      />
      <div className="d-body">
        {view === 'slots' ? (
          <>
            <DateStrip days={DAYS} selected={day} onSelect={setDay} />
            <div className="d-chips">
              {['Hourly guarantee', 'Shift'].map((k) => (
                <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>
                  <T>{k}</T>
                </button>
              ))}
            </div>
            {kind === 'Shift' ? (
              <p className="d-empty"><T>No shifts open for this day.</T></p>
            ) : (
              <div className="d-group">
                {SLOTS.map(([t, a]) => {
                  const k = day + ' ' + t
                  const on = booked.includes(k)
                  return (
                    <div key={t} className="d-row static d-slot">
                      <span className="d-row-txt">
                        <span className="d-row-sub"><T>Hourly guarantee</T></span>
                        <span className="d-row-title"><T>{t}</T></span>
                        <span className="d-zone"><T>● Peak zone · Daun Penh</T></span>
                      </span>
                      <span className="d-slot-r">
                        <b><T>{a}</T></b>
                        <span className="d-muted"><T>per hour</T></span>
                        <button className={'d-mini' + (on ? ' on' : '')} onClick={() => toggle(k)}>
                          <T>{on ? 'Booked ✓' : 'Book'}</T>
                        </button>
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        ) : booked.length ? (
          <div className="d-group">
            {booked.map((k) => (
              <div key={k} className="d-row static">
                <span className="d-row-txt">
                  <span className="d-row-sub"><T>{k.split(' ')[0]}</T> <T>May</T></span>
                  <span className="d-row-title"><T>{k.slice(k.indexOf(' ') + 1)}</T></span>
                </span>
                <button className="d-mini" onClick={() => toggle(k)}>
                  <T>Cancel</T>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="d-empty-state">
            <Icon name="calendar" size={44} stroke={1.4} />
            <p>
              <b><T>No bookings yet</T></b>
              <br />
              <T>Book a slot to lock in hourly earnings.</T>
            </p>
          </div>
        )}
      </div>
      <nav className="d-nav two">
        <button className={view === 'slots' ? 'on' : ''} onClick={() => setView('slots')}>
          <span className="d-nav-ico">
            <Icon name="list" />
          </span>
          <T>Slots</T>
        </button>
        <button className={view === 'mine' ? 'on' : ''} onClick={() => setView('mine')}>
          <span className="d-nav-ico">
            <Icon name="calendar" />
          </span>
          <T>My bookings</T>
        </button>
      </nav>
    </div>
  )
}

/* ---------- Account ---------- */
export type Plan = Exclude<OfferId, 'charge'>
const PLANS: Record<Plan, [name: string, detail: string]> = {
  rent: ['Renting', 'From $5 a day, no deposit'],
  trade: ['Trade-in', '$5.26 a day from your earnings'],
  own: ['Trade-in', '$5.26 a day from your earnings'],
  loan: ['EV Smart Loan', '5–10% interest a year'],
}

export function Account({
  nav,
  vehicle,
  mode = 'petrol',
  onMode,
  onVehicleType,
  charge,
  onUnlink,
  plan = 'rent',
}: {
  nav: Nav
  vehicle: Vehicle
  mode?: Mode
  onMode?: (m: Mode) => void
  onVehicleType?: (vt: VehicleType) => void
  charge?: ChargeState
  onUnlink?: () => void
  plan?: Plan
}) {
  const [unlink, setUnlink] = useState(false)
  const ev = mode === 'ev'
  const [sheet, setSheet] = useState(false)
  const tools: [string, string, () => void][] = [
    ['chat', 'Messages', () => nav.reset('inbox')],
    ['calendar', 'Bookings', () => nav.reset('bookings')],
    ['bulb', 'Tips', () => {}],
    ['diamond', 'Incentives', () => nav.reset('incentives')],
  ]
  return (
    <div className="d-col rel">
      <TopBar
        title=""
        right={
          <>
            <button className="d-iconbtn" aria-label="Settings">
              <Icon name="gear" size={20} />
            </button>
            <HelpAi />
          </>
        }
      />
      <div className="d-body">
        <LangSwitch />
        <button className="d-profile">
          <span className="d-avatar"><T>D</T></span>
          <span className="d-row-txt">
            <span className="d-row-title big"><T>Dara Sok</T></span>
            <span className="d-row-sub">★ 5.0</span>
          </span>
          <span className="d-chev">
            <Icon name="chevron" size={18} />
          </span>
        </button>
        {ev ? (
          <div className="d-card d-plan">
            <span className="d-muted"><T>Your plan now</T></span>
            <b><T>{PLANS[plan][0]}</T></b>
            <span><T>{PLANS[plan][1]}</T></span>
            <span className="d-muted">
              <T>{vehicle.kind}</T> · <T>{vehicle.plate}</T>
            </span>
          </div>
        ) : (
          <div className="d-card d-perf">
            <span className="d-perf-h">
              <T>{vehicle.kind}</T> · <T>{vehicle.plate}</T>
              {vehicle.status === 'review' && <span className="d-pill"><T>In review</T></span>}
            </span>
            <div>
              <span>
                <b>✓ 100%</b>
                <small><T>Acceptance</T></small>
              </span>
              <span>
                <b>○ 100%</b>
                <small><T>Completion</T></small>
              </span>
              <span>
                <b>✕ 0.0%</b>
                <small><T>Cancellation</T></small>
              </span>
            </div>
          </div>
        )}

        {!ev && (
        <>
          <h3 className="d-h3"><T>My tools</T></h3>
          <div className="d-tools">
            {tools.map(([i, l, f]) => (
              <button key={l} onClick={f}>
                <span className="d-tool-ico">
                  <Icon name={i} size={20} />
                  {l === 'Messages' && <i className="d-dot" />}
                </span>
                <T>{l}</T>
              </button>
            ))}
            <button onClick={() => setSheet(true)}>
              <span className="d-tool-ico">
                <Icon name="dots" size={20} />
              </span>
              <T>See all</T>
            </button>
          </div>
        </>
        )}

        <h3 className="d-h3"><T>Learn with us</T></h3>
        <div className="d-card d-learn">
          <div>
            <b><T>Understand your driving quality</T></b>
            <button className="d-pillbtn"><T>Learn more</T></button>
          </div>
          <span className="d-learn-art">
            <Icon name="chart" size={34} />
          </span>
        </div>
        <div className="d-group">
          <ListRow icon="bank" title="Driver Academy" sub="Short lessons to grow your skills" />
          <ListRow icon="bulb" title="Ways to earn more" sub="Peak hours, bookings and bonuses" />
          {ev ? (
            <>
              <ListRow icon="shield" tone="ev" title="Warranty & service" sub="Battery 5 yrs · partner centres" onClick={() => nav.push('warranty')} />
              <ListRow icon="bolt" tone="ev" title="Charging" sub="UnifyCharge · Grab price" onClick={() => nav.push('charging')} />
              <ListRow icon="gift" tone="ev" title="Invite friends" sub="៛40,000 per friend" onClick={() => nav.push('invite')} />
            </>
          ) : (
            <ListRow icon="bolt" tone="ev" title="Try out EV" sub="Ways to get an EV" onClick={() => nav.push('tryev')} />
          )}
        </div>
        {ev && charge && (
          <>
            <h3 className="d-h3"><T>Linked accounts</T></h3>
            <div className="d-group">
              <div className="d-row static">
                <span className="d-row-ico ev">
                  <Icon name="link" size={20} />
                </span>
                <span className="d-row-txt">
                  <span className="d-row-title"><T>UnifyCharge</T></span>
                  <span className="d-row-sub"><T>{charge.linked ? 'Linked · ' + UC_PHONE_MASKED : 'Link now to charge with a discount'}</T></span>
                </span>
                {charge.linked ? (
                  <button className="d-mini" onClick={() => setUnlink(true)}>
                    <T>Unlink</T>
                  </button>
                ) : (
                  <button className="d-mini on" onClick={() => nav.push('charging')}>
                    <T>Link</T>
                  </button>
                )}
              </div>
            </div>
          </>
        )}
        {ev && onVehicleType && (
          <div className="d-demobox">
            <span className="d-muted"><T>Demo · vehicle type</T></span>
            <div className="d-seg">
              {(['2W', '3W', '4W'] as const).map((k) => (
                <button key={k} className={vehicleTypeOf(vehicle) === k ? 'on' : ''} onClick={() => onVehicleType(k)}>
                  <T>{{ '2W': 'Motorbike', '3W': 'Tuk-tuk', '4W': 'Car' }[k]}</T>
                </button>
              ))}
            </div>
            <button className="d-demo" onClick={() => nav.push('cpo')}>
              <T>Demo · operator portals (set Grab prices)</T>
            </button>
          </div>
        )}
        {onMode && (
          <button className="d-demo" onClick={() => onMode(ev ? 'petrol' : 'ev')}>
            <T>Demo · view as</T> <T>{ev ? 'petrol (LPG) driver' : 'EV driver'}</T>
          </button>
        )}
      </div>

      {unlink && onUnlink && <UnlinkSheet onUnlink={onUnlink} onClose={() => setUnlink(false)} />}
      {sheet && (
        <div className="d-scrim" onClick={() => setSheet(false)}>
          <div className="d-bsheet" onClick={(e) => e.stopPropagation()}>
            <span className="d-grab" />
            <h3 className="d-h3"><T>My tools</T></h3>
            <div className="d-tools grid">
              {[...tools, ['crown', 'Benefits', () => {}] as [string, string, () => void], ['people', 'Referrals', () => {}] as [string, string, () => void], ['help', 'Help centre', () => {}] as [string, string, () => void]].map(
                ([i, l, f]) => (
                  <button
                    key={l}
                    onClick={() => {
                      setSheet(false)
                      f()
                    }}
                  >
                    <span className="d-tool-ico">
                      <Icon name={i} size={20} />
                    </span>
                    <T>{l}</T>
                  </button>
                ),
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
