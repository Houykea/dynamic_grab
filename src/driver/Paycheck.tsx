import { T } from '../i18n'
import type { Nav } from './types'
import { riel } from './types'
import type { Ride } from './rides'
import { keptEV, keptLPG } from './rides'
import { EV_DAILY_USD } from './ev'
import { Icon } from './shell'

/**
 * Pay-check after a completed trip. Two numbers only:
 * what you earned (hero) and how much more an EV would have kept (+delta).
 */
export default function Paycheck({ nav, ride, onDone, ev = false }: { nav: Nav; ride: Ride; onDone: () => void; ev?: boolean }) {
  const lpg = keptLPG(ride)
  const evKept = keptEV(ride)

  return (
    <div className="d-pay">
      <div className="d-pay-body">
        <header className="d-pay-hero">
          <span className="d-pay-check" aria-hidden>
            <svg viewBox="0 0 52 52" width="44" height="44">
              <circle cx="26" cy="26" r="24" fill="#fff" />
              <path d="M15 27l7 7 15-16" fill="none" stroke="#0B7A45" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="d-pay-label"><T>Trip completed · You earned</T></span>
          <b className="d-pay-amt"><T>{riel(ev ? evKept : lpg)}</T></b>
        </header>

        {ev ? (
          <section className="d-evtripcard">
            <div className="d-evtrip-h">
              <span>
                <Icon name="bolt" size={16} /> <T>Saved vs LPG</T>
              </span>
              <b>+<T>{riel(evKept - lpg)}</T></b>
            </div>
            <span className="d-muted">
              <T>Energy for this trip:</T> <T>{riel(ride.charge)}</T> <T>instead of</T> <T>{riel(ride.lpg)}</T>
            </span>
          </section>
        ) : (
        <section className="d-evtripcard" aria-label={`With an EV you would keep ${riel(evKept - lpg)} more`}>
          <div className="d-evtrip-h">
            <span>
              <Icon name="bolt" size={16} /> <T>With an EV</T>
            </span>
            <b>+<T>{riel(evKept - lpg)}</T></b>
          </div>
          <div className="d-bar lpg">
            <span className="d-bar-l"><T>LPG</T></span>
            <span className="d-bar-track">
              <span className="d-bar-fill" style={{ width: `${(lpg / evKept) * 100}%` }} />
            </span>
            <span className="d-bar-v"><T>{riel(lpg)}</T></span>
          </div>
          <div className="d-bar ev">
            <span className="d-bar-l"><T>EV</T></span>
            <span className="d-bar-track">
              <span className="d-bar-fill" style={{ width: '100%' }} />
            </span>
            <span className="d-bar-v"><T>{riel(evKept)}</T></span>
          </div>
          <span className="d-muted">
            <T>EV from $</T><T>{EV_DAILY_USD.toFixed(2)}</T><T>/day · $0 down</T>
          </span>
          <button className="d-trybtn" onClick={() => nav.push('tryev')}>
            <Icon name="bolt" size={18} /> <T>Try out EV</T>
          </button>
        </section>
        )}
      </div>

      <footer className="d-pay-foot">
        <button className="d-btn dark" onClick={onDone}>
          <T>Back to map</T>
        </button>
      </footer>
    </div>
  )
}
