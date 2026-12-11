import { BannerImg, T, useT } from '../i18n'
import type { LatLngTuple } from 'leaflet'
import type { Nav } from './types'
import { riel } from './types'
import type { Layers, Station } from './stations'
import { nearest } from './stations'
import type { ChargeState } from './chargeData'
import { GRAB_PRICE, UC_PRICE, rate, totalSaved } from './chargeData'
import { DAILY_GOAL, DAILY_REWARD, EV_EXTRA_PER_TRIP, YESTERDAY_KEPT } from './ev'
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
      <T>{label}</T>
    </button>
  )
  return (
    <div className="d-layers" role="group" aria-label="Show on map">
      {chip('charge', 'bolt', 'Charging')}
      {chip('service', 'wrench', 'Service')}
      {!layers.charge && !layers.service && <span className="d-layer-off"><T>Map layers off</T></span>}
    </div>
  )
}

/* ---------- Help button on the map (always visible, also during trips) ---------- */
export function MapHelp({ onClick }: { onClick: () => void }) {
  return (
    <button className="d-maphelp" onClick={onClick} aria-label="Get help: breakdown, tow, hotline">
      <Icon name="shield" size={18} stroke={2.2} />
      <T>Help</T>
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
          <Icon name={charge ? 'bolt' : 'wrench'} size={16} /> <T>Going to</T> <T>{station.name}</T>
        </span>
        <b className="d-st-eta">{mins} <T>min</T></b>
        <span className="d-muted"><T>{dist.toFixed(1)}</T> <T>km</T></span>
        <button className="d-btn ghost" onClick={onClose}>
          <T>Cancel</T>
        </button>
      </div>
    )

  if (phase === 'here')
    return (
      <div className="d-trip-panel d-stpanel" role="dialog" aria-label={`You're at ${station.name}`}>
        <span className="d-qual-badge">✓</span>
        <h2 className="d-st-name"><T>You're at</T> <T>{station.name}</T></h2>
        {charge ? (
          <>
            <span className="d-muted"><T>Open UnifyCharge and scan the charger.</T></span>
            <button className="d-btn ucb" onClick={() => nav.push('ucapp')}>
              <Icon name="scan" size={20} /> <T>Open UnifyCharge</T>
            </button>
          </>
        ) : (
          <>
            <span className="d-muted"><T>Show your Grab ID at the desk. Warranty repairs are ៛0.</T></span>
            <button className="d-btn" onClick={() => nav.push('warranty')}>
              <T>My warranty</T>
            </button>
          </>
        )}
        <button className="d-link grey center" onClick={onClose}>
          <T>Close</T>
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
          <span className="d-st-name"><T>{station.name}</T></span>
          <span className="d-muted">
            <T>{charge ? 'UnifyCharge' : 'Warranty partner'}</T> · <T>{dist.toFixed(1)}</T> <T>km ·</T> <T>{station.hours}</T>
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
              <small><T>free now</T></small>
            </span>
            <span>
              {linked ? (
                <>
                  <b className="green"><T>{rate(GRAB_PRICE)}</T></b>
                  <small>
                    <s><T>{rate(UC_PRICE)}</T></s> <T>/kWh · Grab price</T>
                  </small>
                </>
              ) : (
                <>
                  <b><T>{rate(UC_PRICE)}</T></b>
                  <small><T>/kWh</T></small>
                </>
              )}
            </span>
          </div>
          <div className="d-plugs">
            {station.plugs!.map((p) => (
              <span key={p}><T>{p}</T></span>
            ))}
            <span className={station.fits ? 'fit' : 'nofit'}><T>{station.fits ? '✓ Fits your EV' : 'Car plugs only'}</T></span>
          </div>
          {!linked && (
            <button className="d-st-link" onClick={() => nav.push('charging')}>
              <Icon name="link" size={18} />
              <span>
                <T>Link UnifyCharge to pay</T> <b><T>{rate(GRAB_PRICE)}</T></b>
              </span>
              <Icon name="chevron" size={16} />
            </button>
          )}
          <div className="d-job-actions">
            <button className="d-btn ghost" onClick={() => nav.push('help')}>
              <T>Help</T>
            </button>
            <button className="d-btn" onClick={onGo} disabled={!station.fits}>
              <T>Go</T>
            </button>
          </div>
        </>
      ) : (
        <>
          <ul className="d-points sm">
            <li>
              <span>✓</span><T>Warranty repairs ៛0</T>
            </li>
            <li>
              <span>✓</span><T>Battery and motor check</T>
            </li>
          </ul>
          <div className="d-job-actions">
            <a className="d-btn ghost" href={`tel:${station.phone!.replace(/\s/g, '')}`}>
              <Icon name="phone" size={18} /> <T>Call</T>
            </a>
            <button className="d-btn" onClick={onGo}>
              <T>Go</T>
            </button>
          </div>
        </>
      )}
    </div>
  )
}

/* ---------- Daily reward: one completed trip = one customer ---------- */
export function DailyReward({ trips, onClick }: { trips: number; onClick?: () => void }) {
  const { t } = useT()
  const done = Math.min(trips, DAILY_GOAL)
  const hit = done === DAILY_GOAL
  const vars = { goal: DAILY_GOAL, amt: riel(DAILY_REWARD), left: DAILY_GOAL - done }
  return (
    <button className="d-card d-daily" onClick={onClick}>
      <span className="d-daily-h">
        <b>{t(hit ? 'You got {amt} today!' : 'Daily reward: {amt}', vars)}</b>
        <span className="d-pill">
          {done}/{DAILY_GOAL}
        </span>
      </span>
      <progress value={done} max={DAILY_GOAL} aria-label={t('Customers served today')} />
      <span className="d-muted">{t(hit ? 'You served {goal} customers today.' : 'Serve {left} more customers today to get it.', vars)}</span>
    </button>
  )
}

/* ---------- EV driver sheet content (replaces "Switch to EV" content) ---------- */
export function EVSheet({
  nav,
  kept,
  trips,
  todayTrips,
  charge,
  driverPos,
  onPick,
}: {
  nav: Nav
  kept: number
  trips: number // EV trips, for fuel savings
  todayTrips: number // all customers served today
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
            <T>Link UnifyCharge to pay</T> <b><T>{rate(GRAB_PRICE)}</T></b><T>/kWh</T>
          </span>
          <Icon name="chevron" size={16} />
        </button>
      )}

      <section className="d-sec">
        <div className="d-sec-h static"><T>Nearest charging</T></div>
        <div className="d-group">
          {near.map((s) => (
            <button key={s.id} className="d-row" onClick={() => onPick(s)}>
              <span className={'d-st-ico charge' + (s.fits ? '' : ' off')}>
                <Icon name="bolt" size={18} stroke={2.2} />
              </span>
              <span className="d-row-txt">
                <span className="d-row-title"><T>{s.name}</T></span>
                <span className="d-row-sub">
                  <T>{s.km.toFixed(1)}</T> <T>km ·</T> <T>{s.fits ? `${s.free}/${s.total} free` : 'Car plugs only'}</T>
                </span>
              </span>
              <b className={'d-near-price' + (charge.linked ? ' green' : '')}><T>{rate(charge.linked ? GRAB_PRICE : UC_PRICE)}</T></b>
              <span className="d-chev">
                <Icon name="chevron" size={18} />
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="d-sec">
        <div className="d-sec-h static"><T>Today's highlights</T></div>
        <div className="d-card d-today">
          <span className="d-muted"><T>You earned today</T></span>
          <b className="d-today-amt"><T>{riel(kept)}</T></b>
          {kept > YESTERDAY_KEPT && (
            <span className="d-today-chip">👏 <T>{riel(kept - YESTERDAY_KEPT)}</T> <T>more than yesterday</T></span>
          )}
          <span className="d-today-save">
            <Icon name="bolt" size={16} />
            {fuelSaved > 0 ? (
              <span>
                <T>You saved</T> <b><T>{riel(fuelSaved)}</T></b> <T>on fuel</T>
              </span>
            ) : (
              <span><T>Each trip saves about</T> <T>{riel(EV_EXTRA_PER_TRIP)}</T> <T>on fuel</T></span>
            )}
          </span>
        </div>
      </section>

      <section className="d-sec">
        <div className="d-sec-h static"><T>Invite friends</T></div>
        <button className="d-banner" onClick={() => nav.push('invite')}>
          <BannerImg src="/banners/invite_friends.png" alt="Invite a friend to drive an EV and get 40,000 riel" />
        </button>
      </section>

      <section className="d-sec">
        <div className="d-sec-h static"><T>News</T></div>
        <DailyReward trips={todayTrips} onClick={() => nav.reset('incentives')} />
        <button className="d-card d-news ev" onClick={() => nav.reset('incentives')}>
          <span className="d-news-ico">
            <Icon name="diamond" />
          </span>
          <span>
            <b><T>EV bonus this week: ៛20,000</T></b>
            <span className="d-muted"><T>Finish 30 trips by Sunday. EV drivers only.</T></span>
          </span>
        </button>
      </section>

      {/* Backup entry; the main one is the Help button on the map */}
      <button className="d-helpcard" onClick={() => nav.push('help')}>
        <span className="d-st-ico service">
          <Icon name="wrench" size={20} stroke={2.2} />
        </span>
        <span className="d-row-txt">
          <span className="d-row-title"><T>Broken down? Get help</T></span>
          <span className="d-row-sub"><T>24/7 hotline · tow · warranty ៛0</T></span>
        </span>
        <span className="d-chev">
          <Icon name="chevron" size={18} />
        </span>
      </button>
    </>
  )
}
