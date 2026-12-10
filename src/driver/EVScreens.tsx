import { T } from '../i18n'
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
          <span className="d-pay-label"><T>Your EV is approved</T></span>
          <b className="d-evw-h"><T>Welcome, EV driver!</T></b>
          <span className="d-pay-sub">
            <T>{vehicle.model}</T> · <T>{vehicle.plate}</T>
          </span>
        </header>

        <h3 className="d-h3 d-center"><T>What's new in your app</T></h3>
        <ul className="d-evw-list">
          <li>
            <span className="d-st-ico charge">
              <Icon name="pin" size={18} />
            </span>
            <T>Map shows charging and service</T>
          </li>
          <li>
            <span className="d-st-ico charge">
              <Icon name="bolt" size={18} />
            </span>
            <span>
              <T>Grab price</T> <b><T>{rate(GRAB_PRICE)}</T></b><T>/kWh</T>
            </span>
          </li>
          <li>
            <span className="d-st-ico service">
              <Icon name="shield" size={18} />
            </span>
            <T>Warranty and 24/7 help</T>
          </li>
        </ul>
        <p className="d-muted d-center"><T>"Switch to EV" offers are gone. You did it.</T></p>
      </div>
      <footer className="d-pay-foot d-two-col">
        <button className="d-btn" onClick={() => nav.reset('charging')}>
          <T>Link UnifyCharge</T>
        </button>
        <button className="d-btn ghost" onClick={() => nav.reset('account')}>
          <T>Go to profile</T>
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
          <b><T>Back on the road in 2 days</T></b>
          <span><T>or we lend you an EV</T></span>
        </section>

        <a className="d-helpbtn call" href={`tel:${HOTLINE.replace(/\s/g, '')}`}>
          <Icon name="phone" size={24} />
          <span>
            <b><T>Call EV hotline</T></b>
            <small>24/7 · <T>{HOTLINE}</T></small>
          </span>
        </a>
        <button className={'d-helpbtn' + (sent ? ' done' : '')} onClick={() => setSent(true)}>
          <Icon name="pin" size={24} />
          <span>
            <b><T>{sent ? 'Location sent ✓' : 'Send my location'}</T></b>
            <small><T>{sent ? 'EV Care will call you in 5 min' : 'So EV Care can find you'}</T></small>
          </span>
        </button>
        <button className={'d-helpbtn' + (tow ? ' done' : '')} onClick={() => setTow(true)}>
          <Icon name="truck" size={24} />
          <span>
            <b><T>{tow ? 'Tow truck on the way ✓' : 'Tow me to a warranty centre'}</T></b>
            <small><T>{tow ? `~35 min · to ${centre.name} · ៛0` : 'Covered by your warranty'}</T></small>
          </span>
        </button>

        {overTrip && <p className="d-muted d-center"><T>Your trip continues in the background.</T></p>}
        {!overTrip && (
        <button className="d-row d-group" onClick={() => nav.push('warranty')}>
          <span className="d-row-ico ev">
            <Icon name="shield" size={20} />
          </span>
          <span className="d-row-txt">
            <span className="d-row-title"><T>My warranty</T></span>
            <span className="d-row-sub"><T>What's covered · partner centres</T></span>
          </span>
          <span className="d-chev">
            <Icon name="chevron" size={18} />
          </span>
        </button>
        )}
        <p className="d-muted d-fine d-center"><T>Sample numbers for the prototype.</T></p>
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
            <span className="d-row-title"><T>{vehicle.model}</T></span>
            <span className="d-row-sub">
              <T>{vehicle.kind}</T> · <T>{vehicle.plate}</T>
            </span>
          </span>
          <span className="d-pill"><T>Active</T></span>
        </section>

        <div className="d-evwin card">
          <span>
            <small><T>Battery</T></small>
            <b className="green"><T>5 yrs</T></b>
            <small><T>until May 2030</T></small>
          </span>
          <span>
            <small><T>Motor & vehicle</T></small>
            <b className="green"><T>2 yrs</T></b>
            <small><T>until May 2027</T></small>
          </span>
        </div>

        <section className="d-card">
          <span className="d-muted"><T>Covered · ៛0 repairs</T></span>
          <ul className="d-points sm">
            <li>
              <span>✓</span><T>Battery, motor, controller</T>
            </li>
            <li>
              <span>✓</span><T>Charging port and cable</T>
            </li>
            <li>
              <span>✓</span><T>Towing to a partner centre</T>
            </li>
          </ul>
          <span className="d-muted"><T>Not covered: tyres, brakes, accidents</T></span>
        </section>

        <h3 className="d-h3"><T>Partner centres</T></h3>
        <div className="d-group">
          {centres.map((s) => (
            <a key={s.id} className="d-row" href={`tel:${s.phone!.replace(/\s/g, '')}`}>
              <span className="d-st-ico service">
                <Icon name="wrench" size={18} stroke={2.2} />
              </span>
              <span className="d-row-txt">
                <span className="d-row-title"><T>{s.name}</T></span>
                <span className="d-row-sub">
                  <T>{s.area}</T> · <T>{s.hours}</T>
                </span>
              </span>
              <span className="d-callchip">
                <Icon name="phone" size={16} /> <T>Call</T>
              </span>
            </a>
          ))}
        </div>

        <button className="d-btn" onClick={() => nav.push('help')}>
          <T>Get help now</T>
        </button>
        <p className="d-muted d-fine d-center"><T>Warranty by Grab's EV partner. Sample terms.</T></p>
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
          <span className="d-muted"><T>For each friend</T></span>
          <b><T>{riel(REWARD)}</T></b>
          <span><T>when they finish</T> {TARGET} <T>EV trips</T></span>
        </section>

        <div className="d-code">
          <span>
            <small className="d-muted"><T>Your code</T></small>
            <b><T>{code}</T></b>
          </span>
          <button className="d-btn" onClick={share}>
            <Icon name="share" size={18} /> <T>{copied ? 'Shared ✓' : 'Share'}</T>
          </button>
        </div>

        <h3 className="d-h3"><T>Your friends</T></h3>
        <div className="d-group">
          {FRIENDS.map((f) => (
            <div key={f.name} className="d-row static">
              <span className="d-avatar sm"><T>{f.name[0]}</T></span>
              <span className="d-row-txt">
                <span className="d-row-title"><T>{f.name}</T></span>
                <span className="d-friend-bar">
                  <i style={{ width: (f.trips / TARGET) * 100 + '%' }} />
                </span>
              </span>
              <span className="d-muted"><T>{f.trips ? `${f.trips}/${TARGET} trips` : 'Invited'}</T></span>
            </div>
          ))}
        </div>
        <p className="d-muted d-fine d-center"><T>Friend must get an EV through Grab. Paid to your Cash Wallet.</T></p>
      </div>
    </>
  )
}
