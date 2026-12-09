import { useState } from 'react'
import type { Nav } from './types'
import { riel } from './types'
import type { Vehicle } from './vehicle'
import { HOTLINE, STATIONS } from './stations'
import { GRAB_PRICE, rate } from './chargeData'
import { Icon, TopBar } from './shell'

/* ---------- Welcome: shown once when the EV is approved, so the new app doesn't confuse ---------- */
export function EVWelcome({ nav, vehicle }: { nav: Nav; vehicle: Vehicle }) {
  return (
    <div className="d-pay">
      <div className="d-pay-body">
        <header className="d-pay-hero">
          <span className="d-evw-ico" aria-hidden>
            <Icon name="bolt" size={34} stroke={2.2} />
          </span>
          <span className="d-pay-label">Your EV is approved</span>
          <b className="d-evw-h">Welcome, EV driver!</b>
          <span className="d-pay-sub">
            {vehicle.model} · {vehicle.plate}
          </span>
        </header>

        <h3 className="d-h3 d-center">What's new in your app</h3>
        <ul className="d-evw-list">
          <li>
            <span className="d-st-ico charge">
              <Icon name="pin" size={18} />
            </span>
            Map shows charging and service
          </li>
          <li>
            <span className="d-st-ico charge">
              <Icon name="bolt" size={18} />
            </span>
            <span>
              Grab price <b>{rate(GRAB_PRICE)}</b>/kWh
            </span>
          </li>
          <li>
            <span className="d-st-ico service">
              <Icon name="shield" size={18} />
            </span>
            Warranty and 24/7 help
          </li>
        </ul>
        <p className="d-muted d-center">"Switch to EV" offers are gone. You did it.</p>
      </div>
      <footer className="d-pay-foot d-two-col">
        <button className="d-btn" onClick={() => nav.reset('charging')}>
          Link UnifyCharge
        </button>
        <button className="d-btn ghost" onClick={() => nav.reset('account')}>
          Go to profile
        </button>
      </footer>
    </div>
  )
}

/* ---------- Get help: one place for breakdowns ---------- */
/** overTrip: opened on top of an active trip, so it must not navigate away (that would end the trip). */
export function GetHelp({ nav, overTrip = false }: { nav: Nav; overTrip?: boolean }) {
  const [sent, setSent] = useState(false)
  const [tow, setTow] = useState(false)
  const centre = STATIONS.find((s) => s.id === 's1')!
  return (
    <>
      <TopBar title="Get help" onBack={nav.pop} />
      <div className="d-body">
        <section className="d-uptime">
          <Icon name="shield" size={26} />
          <b>Back on the road in 2 days</b>
          <span>or we lend you an EV</span>
        </section>

        <a className="d-helpbtn call" href={`tel:${HOTLINE.replace(/\s/g, '')}`}>
          <Icon name="phone" size={24} />
          <span>
            <b>Call EV hotline</b>
            <small>24/7 · {HOTLINE}</small>
          </span>
        </a>
        <button className={'d-helpbtn' + (sent ? ' done' : '')} onClick={() => setSent(true)}>
          <Icon name="pin" size={24} />
          <span>
            <b>{sent ? 'Location sent ✓' : 'Send my location'}</b>
            <small>{sent ? 'EV Care will call you in 5 min' : 'So EV Care can find you'}</small>
          </span>
        </button>
        <button className={'d-helpbtn' + (tow ? ' done' : '')} onClick={() => setTow(true)}>
          <Icon name="truck" size={24} />
          <span>
            <b>{tow ? 'Tow truck on the way ✓' : 'Tow me to a warranty centre'}</b>
            <small>{tow ? `~35 min · to ${centre.name} · ៛0` : 'Covered by your warranty'}</small>
          </span>
        </button>

        {overTrip && <p className="d-muted d-center">Your trip continues in the background.</p>}
        {!overTrip && (
        <button className="d-row d-group" onClick={() => nav.push('warranty')}>
          <span className="d-row-ico ev">
            <Icon name="shield" size={20} />
          </span>
          <span className="d-row-txt">
            <span className="d-row-title">My warranty</span>
            <span className="d-row-sub">What's covered · partner centres</span>
          </span>
          <span className="d-chev">
            <Icon name="chevron" size={18} />
          </span>
        </button>
        )}
        <p className="d-muted d-fine d-center">Sample numbers for the prototype.</p>
      </div>
    </>
  )
}

/* ---------- Warranty (through Grab's partner, when converted with Grab) ---------- */
export function Warranty({ nav, vehicle }: { nav: Nav; vehicle: Vehicle }) {
  const centres = STATIONS.filter((s) => s.kind === 'service')
  return (
    <>
      <TopBar title="My warranty" onBack={nav.pop} />
      <div className="d-body">
        <section className="d-card d-wvh">
          <span className="d-st-ico charge">
            <Icon name="car" size={20} />
          </span>
          <span className="d-row-txt">
            <span className="d-row-title">{vehicle.model}</span>
            <span className="d-row-sub">
              {vehicle.kind} · {vehicle.plate}
            </span>
          </span>
          <span className="d-pill">Active</span>
        </section>

        <div className="d-evwin card">
          <span>
            <small>Battery</small>
            <b className="green">5 yrs</b>
            <small>until May 2030</small>
          </span>
          <span>
            <small>Motor & vehicle</small>
            <b className="green">2 yrs</b>
            <small>until May 2027</small>
          </span>
        </div>

        <section className="d-card">
          <span className="d-muted">Covered · ៛0 repairs</span>
          <ul className="d-points sm">
            <li>
              <span>✓</span>Battery, motor, controller
            </li>
            <li>
              <span>✓</span>Charging port and cable
            </li>
            <li>
              <span>✓</span>Towing to a partner centre
            </li>
          </ul>
          <span className="d-muted">Not covered: tyres, brakes, accidents</span>
        </section>

        <h3 className="d-h3">Partner centres</h3>
        <div className="d-group">
          {centres.map((s) => (
            <a key={s.id} className="d-row" href={`tel:${s.phone!.replace(/\s/g, '')}`}>
              <span className="d-st-ico service">
                <Icon name="wrench" size={18} stroke={2.2} />
              </span>
              <span className="d-row-txt">
                <span className="d-row-title">{s.name}</span>
                <span className="d-row-sub">
                  {s.area} · {s.hours}
                </span>
              </span>
              <span className="d-callchip">
                <Icon name="phone" size={16} /> Call
              </span>
            </a>
          ))}
        </div>

        <button className="d-btn" onClick={() => nav.push('help')}>
          Get help now
        </button>
        <p className="d-muted d-fine d-center">Warranty by Grab's EV partner. Sample terms.</p>
      </div>
    </>
  )
}

/* ---------- Invite friends (EV side only) ---------- */
const REWARD = 40000
const TARGET = 30
const FRIENDS = [
  { name: 'Sokha', trips: 12 },
  { name: 'Rith', trips: 0 },
]

export function Invite({ nav }: { nav: Nav }) {
  const [copied, setCopied] = useState(false)
  const code = 'DARA1042'
  const share = async () => {
    const text = `Drive an EV with Grab. Use my code ${code}.`
    try {
      if (navigator.share) await navigator.share({ text })
      else await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      /* cancelled */
    }
  }
  return (
    <>
      <TopBar title="Invite friends" onBack={nav.pop} />
      <div className="d-body">
        <section className="d-chhero">
          <span className="d-muted">For each friend</span>
          <b>{riel(REWARD)}</b>
          <span>when they finish {TARGET} EV trips</span>
        </section>

        <div className="d-code">
          <span>
            <small className="d-muted">Your code</small>
            <b>{code}</b>
          </span>
          <button className="d-btn" onClick={share}>
            <Icon name="share" size={18} /> {copied ? 'Shared ✓' : 'Share'}
          </button>
        </div>

        <h3 className="d-h3">Your friends</h3>
        <div className="d-group">
          {FRIENDS.map((f) => (
            <div key={f.name} className="d-row static">
              <span className="d-avatar sm">{f.name[0]}</span>
              <span className="d-row-txt">
                <span className="d-row-title">{f.name}</span>
                <span className="d-friend-bar">
                  <i style={{ width: (f.trips / TARGET) * 100 + '%' }} />
                </span>
              </span>
              <span className="d-muted">{f.trips ? `${f.trips}/${TARGET} trips` : 'Invited'}</span>
            </div>
          ))}
        </div>
        <p className="d-muted d-fine d-center">Friend must get an EV through Grab. Paid to your Cash Wallet.</p>
      </div>
    </>
  )
}
