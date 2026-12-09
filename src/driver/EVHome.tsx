import type { LatLngTuple } from 'leaflet'
import type { Nav } from './types'
import { riel } from './types'
import type { Layers, Station } from './stations'
import { nearest } from './stations'
import type { ChargeState } from './chargeData'
import { GRAB_PRICE, UC_PRICE, rate, totalSaved } from './chargeData'
import { EV_EXTRA_PER_TRIP, YESTERDAY_KEPT } from './ev'
import { Icon } from './shell'

export type StationPhase = 'view' | 'going' | 'here'
export const EV_BATTERY = 64 // % (mock)

/* ---------- Map layer toggles (top of the map) ---------- */
export function LayerChips({ layers, onChange }: { layers: Layers; onChange: (l: Layers) => void }) {
  const chip = (key: keyof Layers, icon: string, label: string) => (
    <button
      className={'d-layer ' + key + (layers[key] ? ' on' : '')}
      aria-pressed={layers[key]}
      onClick={() => onChange({ ...layers, [key]: !layers[key] })}
    >
      <Icon name={icon} size={16} stroke={2.2} />
      {label}
    </button>
  )
  return (
    <div className="d-layers" role="group" aria-label="Show on map">
      {chip('charge', 'bolt', 'Charging')}
      {chip('service', 'wrench', 'Service')}
      {!layers.charge && !layers.service && <span className="d-layer-off">Map layers off</span>}
    </div>
  )
}

/* ---------- Help button on the map (always visible, also during trips) ---------- */
export function MapHelp({ onClick }: { onClick: () => void }) {
  return (
    <button className="d-maphelp" onClick={onClick} aria-label="Get help: breakdown, tow, hotline">
      <Icon name="shield" size={18} stroke={2.2} />
      Help
    </button>
  )
}

/* ---------- Station panel (replaces the sheet when a pin is tapped) ---------- */
export function StationPanel({
  station,
  dist,
  phase,
  linked,
  nav,
  onGo,
  onClose,
}: {
  station: Station
  dist: number
  phase: StationPhase
  linked: boolean
  nav: Nav
  onGo: () => void
  onClose: () => void
}) {
  const charge = station.kind === 'charge'
  const mins = Math.max(2, Math.round(dist * 3.5))

  if (phase === 'going')
    return (
      <div className="d-trip-panel d-stpanel" role="status">
        <span className="d-job-kind">
          <Icon name={charge ? 'bolt' : 'wrench'} size={16} /> Going to {station.name}
        </span>
        <b className="d-st-eta">{mins} min</b>
        <span className="d-muted">{dist.toFixed(1)} km</span>
        <button className="d-btn ghost" onClick={onClose}>
          Cancel
        </button>
      </div>
    )

  if (phase === 'here')
    return (
      <div className="d-trip-panel d-stpanel" role="dialog" aria-label={`You're at ${station.name}`}>
        <span className="d-qual-badge">✓</span>
        <h2 className="d-st-name">You're at {station.name}</h2>
        {charge ? (
          <>
            <span className="d-muted">Open UnifyCharge and scan the charger.</span>
            <button className="d-btn ucb" onClick={() => nav.push('ucapp')}>
              <Icon name="scan" size={20} /> Open UnifyCharge
            </button>
          </>
        ) : (
          <>
            <span className="d-muted">Show your Grab ID at the desk. Warranty repairs are ៛0.</span>
            <button className="d-btn" onClick={() => nav.push('warranty')}>
              My warranty
            </button>
          </>
        )}
        <button className="d-link grey center" onClick={onClose}>
          Close
        </button>
      </div>
    )

  return (
    <div className="d-trip-panel d-stpanel" role="dialog" aria-label={station.name}>
      <div className="d-st-h">
        <span className={'d-st-ico ' + station.kind}>
          <Icon name={charge ? 'bolt' : 'wrench'} size={20} stroke={2.2} />
        </span>
        <span className="d-row-txt">
          <span className="d-st-name">{station.name}</span>
          <span className="d-muted">
            {charge ? 'UnifyCharge' : 'Warranty partner'} · {dist.toFixed(1)} km · {station.hours}
          </span>
        </span>
        <button className="d-iconbtn" aria-label="Close" onClick={onClose}>
          <Icon name="close" size={20} />
        </button>
      </div>

      {charge ? (
        <>
          <div className="d-st-stats">
            <span>
              <b className={station.free ? 'green' : 'red'}>
                {station.free}/{station.total}
              </b>
              <small>free now</small>
            </span>
            <span>
              {linked ? (
                <>
                  <b className="green">{rate(GRAB_PRICE)}</b>
                  <small>
                    <s>{rate(UC_PRICE)}</s> /kWh · Grab price
                  </small>
                </>
              ) : (
                <>
                  <b>{rate(UC_PRICE)}</b>
                  <small>/kWh</small>
                </>
              )}
            </span>
          </div>
          <div className="d-plugs">
            {station.plugs!.map((p) => (
              <span key={p}>{p}</span>
            ))}
            <span className={station.fits ? 'fit' : 'nofit'}>{station.fits ? '✓ Fits your EV' : 'Car plugs only'}</span>
          </div>
          {!linked && (
            <button className="d-st-link" onClick={() => nav.push('charging')}>
              <Icon name="link" size={18} />
              <span>
                Link UnifyCharge to pay <b>{rate(GRAB_PRICE)}</b>
              </span>
              <Icon name="chevron" size={16} />
            </button>
          )}
          <div className="d-job-actions">
            <button className="d-btn ghost" onClick={() => nav.push('help')}>
              Help
            </button>
            <button className="d-btn" onClick={onGo} disabled={!station.fits}>
              Go
            </button>
          </div>
        </>
      ) : (
        <>
          <ul className="d-points sm">
            <li>
              <span>✓</span>Warranty repairs ៛0
            </li>
            <li>
              <span>✓</span>Battery and motor check
            </li>
          </ul>
          <div className="d-job-actions">
            <a className="d-btn ghost" href={`tel:${station.phone!.replace(/\s/g, '')}`}>
              <Icon name="phone" size={18} /> Call
            </a>
            <button className="d-btn" onClick={onGo}>
              Go
            </button>
          </div>
        </>
      )}
    </div>
  )
}

/* ---------- EV driver sheet content (replaces "Switch to EV" content) ---------- */
export function EVSheet({
  nav,
  kept,
  trips,
  charge,
  driverPos,
  onPick,
}: {
  nav: Nav
  kept: number
  trips: number
  charge: ChargeState
  driverPos: LatLngTuple
  onPick: (s: Station) => void
}) {
  const near = nearest(driverPos, 'charge', 3)
  const fuelSaved = trips * EV_EXTRA_PER_TRIP + totalSaved(charge) // EV trips vs LPG + charging discount

  return (
    <>
      {/* One-line prompt until linked; prices already show in the list below */}
      {!charge.linked && (
        <button className="d-st-link" onClick={() => nav.push('charging')}>
          <Icon name="link" size={18} />
          <span>
            Link UnifyCharge to pay <b>{rate(GRAB_PRICE)}</b>/kWh
          </span>
          <Icon name="chevron" size={16} />
        </button>
      )}

      <section className="d-sec">
        <div className="d-sec-h static">Nearest charging</div>
        <div className="d-group">
          {near.map((s) => (
            <button key={s.id} className="d-row" onClick={() => onPick(s)}>
              <span className={'d-st-ico charge' + (s.fits ? '' : ' off')}>
                <Icon name="bolt" size={18} stroke={2.2} />
              </span>
              <span className="d-row-txt">
                <span className="d-row-title">{s.name}</span>
                <span className="d-row-sub">
                  {s.km.toFixed(1)} km · {s.fits ? `${s.free}/${s.total} free` : 'Car plugs only'}
                </span>
              </span>
              <b className={'d-near-price' + (charge.linked ? ' green' : '')}>{rate(charge.linked ? GRAB_PRICE : UC_PRICE)}</b>
              <span className="d-chev">
                <Icon name="chevron" size={18} />
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="d-sec">
        <div className="d-sec-h static">Today's highlights</div>
        <div className="d-card d-today">
          <span className="d-muted">You earned today</span>
          <b className="d-today-amt">{riel(kept)}</b>
          {kept > YESTERDAY_KEPT && (
            <span className="d-today-chip">👏 {riel(kept - YESTERDAY_KEPT)} more than yesterday</span>
          )}
          <span className="d-today-save">
            <Icon name="bolt" size={16} />
            {fuelSaved > 0 ? (
              <span>
                You saved <b>{riel(fuelSaved)}</b> on fuel
              </span>
            ) : (
              <span>Each trip saves about {riel(EV_EXTRA_PER_TRIP)} on fuel</span>
            )}
          </span>
        </div>
      </section>

      <section className="d-sec">
        <div className="d-sec-h static">Invite friends</div>
        <button className="d-banner" onClick={() => nav.push('invite')}>
          <img src="/banners/invite_friends.png" alt="Invite a friend to drive an EV and get 40,000 riel" draggable={false} />
        </button>
      </section>

      <section className="d-sec">
        <div className="d-sec-h static">News</div>
        <button className="d-card d-news ev" onClick={() => nav.reset('incentives')}>
          <span className="d-news-ico">
            <Icon name="diamond" />
          </span>
          <span>
            <b>EV bonus this week: ៛20,000</b>
            <span className="d-muted">Finish 30 trips by Sunday. EV drivers only.</span>
          </span>
        </button>
      </section>

      {/* Backup entry; the main one is the Help button on the map */}
      <button className="d-helpcard" onClick={() => nav.push('help')}>
        <span className="d-st-ico service">
          <Icon name="wrench" size={20} stroke={2.2} />
        </span>
        <span className="d-row-txt">
          <span className="d-row-title">Broken down? Get help</span>
          <span className="d-row-sub">24/7 hotline · tow · warranty ៛0</span>
        </span>
        <span className="d-chev">
          <Icon name="chevron" size={18} />
        </span>
      </button>
    </>
  )
}
