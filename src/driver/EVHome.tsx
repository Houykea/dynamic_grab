import { BannerImg, T, useT } from '../i18n'
import type { LatLngTuple } from 'leaflet'
import type { Nav } from './types'
import { riel } from './types'
import type { Layers } from './stations'
import type { ChargeState } from './chargeData'
import { bestDiscount, rate, totalSaved } from './chargeData'
import { DAILY_GOAL, DAILY_REWARD, EV_EXTRA_PER_TRIP, YESTERDAY_KEPT } from './ev'
import { Icon } from './shell'
import type { ChargeStation } from './partner/network'
import { operatorOf } from './partner/network'
import type { Driver } from './partner/pricing'
import type { Label } from './partner/labels'
import { panelLabels, pinLabels } from './partner/labels'
import type { AnyStation } from './stationView'
import type { Station } from './stations'
import { activeRule } from './partner/rules'
import { useRules } from './partner/ucnet'
import { usePoints } from './partner/pointsStore'
import { fitsDriver, isCharge, isPoint, nearestCharge, profileOfDriver } from './stationView'

export type StationPhase = 'view' | 'going' | 'here'
export const EV_BATTERY = 64 // % (mock)


/** One label as a small pill; price labels get the station's own price filled in. */
export function LabelPill({ l }: { l: Label }) {
  const { t } = useT()
  return <span className={'d-lbl ' + l.tone + (l.kind === 'price' ? ' price' : '')}>{t(l.text, { price: l.price !== undefined ? rate(l.price) : '' })}</span>
}

/* ---------- Map layer toggles (top of the map) + label legend ---------- */
export function LayerChips({ layers, onChange, onLegend }: { layers: Layers; onChange: (l: Layers) => void; onLegend: () => void }) {
  const { t } = useT()
  const chip = (key: keyof Layers, icon: string, label: string) => (
    <button
      className={'d-layer ' + key + (layers[key] ? ' on' : '')}
      aria-pressed={layers[key]}
      onClick={() => onChange({ ...layers, [key]: !layers[key], ...(key === 'partners' && !layers.partners ? { charge: true } : {}) })}
    >
      <Icon name={icon} size={16} stroke={2.2} />
      <T>{label}</T>
    </button>
  )
  return (
    <div className="d-layers" role="group" aria-label={t('Show on map')}>
      {chip('charge', 'bolt', 'Charging')}
      {chip('partners', 'diamond', 'Grab partners')}
      {chip('service', 'wrench', 'Service')}
      <button className="d-layer info" aria-label={t('What do the labels mean?')} onClick={onLegend}>
        <Icon name="help" size={18} stroke={2.2} />
      </button>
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
  driver,
  nav,
  onGo,
  onClose,
}: {
  station: ChargeStation | Station
  dist: number
  phase: StationPhase
  driver: Driver
  nav: Nav
  onGo: () => void
  onClose: () => void
}) {
  const rules = useRules()
  const charge = isCharge(station)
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

  const head = (
    <div className="d-st-h">
      <span className={'d-st-ico ' + station.kind}>
        <Icon name={charge ? 'bolt' : 'wrench'} size={20} stroke={2.2} />
      </span>
      <span className="d-row-txt">
        <span className="d-st-name"><T>{station.name}</T></span>
        <span className="d-muted">
          <T>{charge ? operatorOf(station).name : 'Warranty partner'}</T> · <T>{dist.toFixed(1)}</T> <T>km ·</T> <T>{station.hours}</T>
        </span>
      </span>
      <button className="d-iconbtn" aria-label="Close" onClick={onClose}>
        <Icon name="close" size={20} />
      </button>
    </div>
  )

  if (!charge)
    return (
      <div className="d-trip-panel d-stpanel" role="dialog" aria-label={station.name}>
        {head}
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
      </div>
    )

  const rule = activeRule(rules, station.id)
  // Fit uses how the EV charges: a swap-only or socket-only EV can't use a public plug even if one would fit its type
  const fits = fitsDriver(station, driver)
  const plugEV = profileOfDriver(driver).methods.includes('plug')
  const labels = panelLabels(station, rules, driver)
    .filter((l) => l.kind !== 'price' && l.kind !== 'link' && l.kind !== 'fits' && l.kind !== 'nofit')
    .concat(fits ? { kind: 'fits', text: 'Fits your EV', tone: 'green' } : { kind: 'nofit', text: plugEV ? 'No plug for your EV' : "Your EV doesn't use public chargers", tone: 'red' })
  return (
    <div className="d-trip-panel d-stpanel" role="dialog" aria-label={station.name}>
      {head}
      <div className="d-lbls">
        {labels.map((l) => (
          <LabelPill key={l.kind} l={l} />
        ))}
      </div>
      <div className="d-st-stats">
        <span>
          <b className={station.free ? 'green' : 'red'}>
            {station.free}/{station.total}
          </b>
          <small><T>free now</T></small>
        </span>
        <span>
          {rule && driver.linked ? (
            <>
              <b className="green"><T>{rate(rule.price)}</T></b>
              <small>
                <s><T>{rate(station.normalPrice)}</T></s> <T>/kWh · Grab price</T>
              </small>
            </>
          ) : (
            <>
              <b><T>{rate(station.normalPrice)}</T></b>
              <small><T>{rule ? '/kWh · normal price' : '/kWh · not a Grab partner'}</T></small>
            </>
          )}
        </span>
      </div>
      <div className="d-plugs">
        {station.connectors.map((c) => (
          <span key={c.label} className={plugEV && c.fits.includes(driver.vehicleType) ? 'fit' : ''}>
            <T>{c.label}</T>
          </span>
        ))}
      </div>
      {station.network === 'roaming' && (
        <p className="d-st-note blue"><T>Roaming: another network's charger. Start and pay in UnifyCharge as usual.</T></p>
      )}
      {rule && !driver.linked && (
        <button className="d-st-link" onClick={() => nav.push('charging')}>
          <Icon name="link" size={18} />
          <span>
            <T>Link UnifyCharge to pay</T> <b><T>{rate(rule.price)}</T></b> <T>here</T>
          </span>
          <Icon name="chevron" size={16} />
        </button>
      )}
      <div className="d-job-actions">
        <button className="d-btn ghost" onClick={() => nav.push('help')}>
          <T>Help</T>
        </button>
        <button className="d-btn" onClick={onGo} disabled={!fits}>
          <T>{fits ? 'Go' : plugEV ? 'No plug for your EV' : "Can't charge here"}</T>
        </button>
      </div>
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
  driver,
  driverPos,
  onPick,
  onReport,
}: {
  nav: Nav
  kept: number
  trips: number // EV trips, for fuel savings
  todayTrips: number // all customers served today
  charge: ChargeState
  driver: Driver
  driverPos: LatLngTuple
  onPick: (s: AnyStation) => void
  onReport: () => void
}) {
  const rules = useRules()
  const points = usePoints()
  const near = nearestCharge(driverPos, driver, 4, points)
  const best = bestDiscount(rules)
  const fuelSaved = trips * EV_EXTRA_PER_TRIP + totalSaved(charge) // EV trips vs LPG + charging discount
  const plugEV = profileOfDriver(driver).methods.includes('plug')

  return (
    <>
      {/* One-line prompt until linked (only for EVs that use public plug chargers) */}
      {!charge.linked && plugEV && (
        <button className="d-st-link" onClick={() => nav.push('charging')}>
          <Icon name="link" size={18} />
          <span>
            <T>Link UnifyCharge: up to</T> <b>{best}%</b> <T>off at Grab partners</T>
          </span>
          <Icon name="chevron" size={16} />
        </button>
      )}

      <section className="d-sec">
        <div className="d-sec-h static"><T>Nearest charging</T></div>
        <div className="d-group">
          {near.map(({ s, km: d, fits }) => {
            if (isPoint(s)) {
              const swap = s.method === 'swap'
              const unverified = s.status === 'unverified'
              const grab = s.grabPrice !== null && !unverified
              return (
                <button key={s.id} className="d-row" onClick={() => onPick(s)}>
                  <span className={'d-st-ico ' + (fits ? s.method : 'off')}>
                    <Icon name={swap ? 'battery' : 'plug'} size={18} stroke={2.2} />
                  </span>
                  <span className="d-row-txt">
                    <span className="d-row-title"><T>{s.name}</T></span>
                    <span className="d-row-sub">
                      <T>{d.toFixed(1)}</T> <T>km ·</T>{' '}
                      {!fits || unverified ? (
                        <T>{!fits ? "Can't charge here" : 'Not checked by Grab'}</T>
                      ) : (
                        <>
                          {s.ready}/{s.total} <T>{swap ? 'packs ready' : 'sockets free'}</T>
                        </>
                      )}
                    </span>
                  </span>
                  <span className="d-near-r">
                    <b className={'d-near-price' + (grab && driver.active ? ' green' : '')}><T>{unverified ? '?' : rate(grab ? s.grabPrice! : s.normalPrice)}</T></b>
                    <LabelPill l={grab ? { kind: 'partner', text: swap ? 'Grab swap' : 'Grab socket', tone: 'green' } : { kind: 'normal', text: unverified ? 'Unverified' : 'Normal price', tone: 'grey' }} />
                  </span>
                  <span className="d-chev">
                    <Icon name="chevron" size={18} />
                  </span>
                </button>
              )
            }
            const [state, price] = pinLabels(s, rules, driver)
            const partner = state.kind === 'partner'
            return (
              <button key={s.id} className="d-row" onClick={() => onPick(s)}>
                <span className={'d-st-ico charge' + (fits ? '' : ' off')}>
                  <Icon name="bolt" size={18} stroke={2.2} />
                </span>
                <span className="d-row-txt">
                  <span className="d-row-title">
                    <T>{s.name}</T>
                    {s.network === 'roaming' && <span className="d-lbl blue mini"><T>ROAMING</T></span>}
                  </span>
                  <span className="d-row-sub">
                    <T>{d.toFixed(1)}</T> <T>km ·</T> <T>{fits ? `${s.free}/${s.total} free` : plugEV ? 'No plug for your EV' : "Can't charge here"}</T>
                  </span>
                </span>
                <span className="d-near-r">
                  <b className={'d-near-price' + (partner && driver.linked ? ' green' : '')}><T>{rate(price.price!)}</T></b>
                  <LabelPill l={partner ? state : { kind: 'normal', text: 'Normal price', tone: 'grey' }} />
                </span>
                <span className="d-chev">
                  <Icon name="chevron" size={18} />
                </span>
              </button>
            )
          })}
        </div>
        <button className="d-report" onClick={onReport}>
          <Icon name="plus" size={18} /> <T>Report a charging spot</T>
        </button>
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
