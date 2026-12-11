import { useState } from 'react'
import type { LatLngTuple } from 'leaflet'
import { T, useT } from '../i18n'
import type { Nav } from './types'
import { riel } from './types'
import { Icon } from './shell'
import { rate } from './chargeData'
import type { ChargeSession } from './chargeData'
import { nowTime } from './rides'
import type { StationPhase } from './EVHome'
import type { Driver } from './partner/pricing'
import type { ChargePoint, ChargeProfile, Method } from './partner/points'
import { CHANNEL, PACK_KWH, POINT_DAILY_CAP, SOCKET_HOURS, SOCKET_KW, pointQuote } from './partner/points'
import { reportPoint } from './partner/pointsStore'
import { fitsDriver, profileOfDriver } from './stationView'

const SOURCE_LABEL: Record<ChargePoint['source'], string> = {
  'swap-partner': 'Grab swap partner',
  'grab-hub': 'Grab hub',
  merchant: 'Grab partner shop',
  'driver-report': 'Reported by drivers',
}

/** Why this point doesn't fit the driver's EV, in one line. */
function noFitReason(p: ChargePoint, prof: ChargeProfile) {
  if (p.method === 'socket') return "Your EV doesn't charge from a wall socket"
  return prof.methods.includes('swap') ? "Your battery doesn't fit this cabinet" : "Your EV doesn't use battery swap"
}

/** Grab uses at the Grab price today, for the daily cap. All demo sessions are today. */
const usesToday = (sessions: ChargeSession[], m: ChargePoint['method']) => sessions.filter((s) => s.method === m && s.saved > 0).length

const newId = () => 'P-' + Date.now().toString(36).toUpperCase().slice(-6)

/* =====================================================================
   Swap cabinet / wall socket panel (replaces the sheet when the pin is tapped)
   view → Go → "You're here" → scan and pay in Grab → paid
   ===================================================================== */
export function PointPanel({
  point: p,
  dist,
  phase,
  driver,
  cash,
  sessions,
  nav,
  onGo,
  onClose,
  onPay,
}: {
  point: ChargePoint
  dist: number
  phase: StationPhase
  driver: Driver
  cash: number
  sessions: ChargeSession[]
  nav: Nav
  onGo: () => void
  onClose: () => void
  onPay: (r: ChargeSession) => void
}) {
  const { t } = useT()
  const prof = profileOfDriver(driver)
  const fits = fitsDriver(p, driver)
  const swap = p.method === 'swap'
  const unverified = p.status === 'unverified'
  const icon = swap ? 'battery' : 'plug'
  const mins = Math.max(2, Math.round(dist * 3.5))
  const [hours, setHours] = useState(Math.max(1, SOCKET_HOURS[driver.vehicleType]))
  const [paid, setPaid] = useState<ChargeSession | null>(null)
  const [confirmed, setConfirmed] = useState(false)

  const qty = swap ? 1 : hours
  const used = usesToday(sessions, p.method)
  const q = pointQuote(p, driver.active, used, qty)
  const unit = t(swap ? '/swap' : '/hour')

  if (phase === 'going')
    return (
      <div className="d-trip-panel d-stpanel" role="status">
        <span className="d-job-kind">
          <Icon name={icon} size={16} /> <T>Going to</T> <T>{p.name}</T>
        </span>
        <b className="d-st-eta">{mins} <T>min</T></b>
        <span className="d-muted"><T>{dist.toFixed(1)}</T> <T>km</T></span>
        <button className="d-btn ghost" onClick={onClose}>
          <T>Cancel</T>
        </button>
      </div>
    )

  if (phase === 'here') {
    if (paid)
      return (
        <div className="d-trip-panel d-stpanel" role="dialog" aria-label={t('Paid')}>
          <span className="d-qual-badge">✓</span>
          <h2 className="d-st-name"><T>Paid</T> <T>{riel(paid.paid)}</T></h2>
          {paid.saved > 0 && <span className="d-pill center"><T>Saved</T> <T>{riel(paid.saved)}</T></span>}
          <span className="d-muted">{t('Paid to {op} from your Cash Wallet. Grab pays the discount.', { op: p.operator })}</span>
          <button className="d-btn" onClick={onClose}>
            <T>Done</T>
          </button>
        </div>
      )

    // Not a Grab place yet: the driver pays the owner directly
    if (unverified || p.grabPrice === null)
      return (
        <div className="d-trip-panel d-stpanel" role="dialog" aria-label={`You're at ${p.name}`}>
          <h2 className="d-st-name"><T>You're at</T> <T>{p.name}</T></h2>
          <p className="d-st-note amber">
            <T>{unverified ? 'Grab has not checked this spot yet. Pay the owner directly.' : 'Not a Grab partner yet. Pay the shop directly at the normal price.'}</T>
          </p>
          {unverified && (
            <button
              className="d-btn ghost"
              disabled={confirmed}
              onClick={() => {
                reportPoint({ pos: p.pos, method: p.method, name: p.name })
                setConfirmed(true)
              }}
            >
              <T>{confirmed ? 'Thanks. Grab will check it.' : 'Yes, I can charge here'}</T>
            </button>
          )}
          <button className="d-btn" onClick={onClose}>
            <T>Close</T>
          </button>
        </div>
      )

    const low = cash < q.paid
    return (
      <div className="d-trip-panel d-stpanel" role="dialog" aria-label={`You're at ${p.name}`}>
        <h2 className="d-st-name"><T>You're at</T> <T>{p.name}</T></h2>
        <span className="d-muted">
          <T>{swap ? 'Put your empty pack in an open slot. Then scan the cabinet QR with Grab.' : 'Plug your charger into a free socket. Then scan the Grab QR at the counter.'}</T>
        </span>
        {!swap && (
          <div className="d-seg" role="radiogroup" aria-label={t('Hours')}>
            {[1, 2, 3, 4].map((h) => (
              <button key={h} role="radio" aria-checked={hours === h} className={hours === h ? 'on' : ''} onClick={() => setHours(h)}>
                {h} <T>h</T>
              </button>
            ))}
          </div>
        )}
        <div className="d-receipt">
          <p>
            <span><T>Normal price</T></span>
            <b><T>{riel(q.normal)}</T></b>
          </p>
          {q.saved > 0 && (
            <p className="green">
              <span><T>Grab price</T></span>
              <b>-<T>{riel(q.saved)}</T></b>
            </p>
          )}
          {q.capped && (
            <p>
              <span>{t('Grab price used {n} times today (daily limit)', { n: POINT_DAILY_CAP[p.method] })}</span>
              <b />
            </p>
          )}
          <p className="total">
            <span><T>You pay</T></span>
            <b><T>{riel(q.paid)}</T></b>
          </p>
        </div>
        {low && <p className="d-st-note amber">{t('Cash Wallet has {amt}. Not enough to pay.', { amt: riel(cash) })}</p>}
        <button
          className="d-btn"
          disabled={low}
          onClick={() => {
            const r: ChargeSession = {
              id: newId(),
              stationId: p.id,
              place: p.name,
              network: 'direct',
              operatorName: p.operator,
              time: 'Today ' + nowTime(),
              kwh: swap ? PACK_KWH[p.swapNet!] : Math.round(hours * SOCKET_KW * 10) / 10,
              kwhOverCap: 0,
              normalAmount: q.normal,
              paid: q.paid,
              saved: q.saved,
              ruleVersion: null,
              method: p.method,
              qty,
            }
            setPaid(r)
            onPay(r)
          }}
        >
          <Icon name="scan" size={20} /> {t('Scan and pay {amt}', { amt: riel(q.paid) })}
        </button>
        <button className="d-link grey center" onClick={onClose}>
          <T>Close</T>
        </button>
      </div>
    )
  }

  const noPack = swap && p.ready === 0
  return (
    <div className="d-trip-panel d-stpanel" role="dialog" aria-label={p.name}>
      <div className="d-st-h">
        <span className={'d-st-ico ' + p.method}>
          <Icon name={icon} size={20} stroke={2.2} />
        </span>
        <span className="d-row-txt">
          <span className="d-st-name"><T>{p.name}</T></span>
          <span className="d-muted">
            <T>{p.operator}</T> · <T>{dist.toFixed(1)}</T> <T>km ·</T> <T>{p.hours}</T>
          </span>
        </span>
        <button className="d-iconbtn" aria-label="Close" onClick={onClose}>
          <Icon name="close" size={20} />
        </button>
      </div>
      <div className="d-lbls">
        <span className={'d-lbl ' + (swap ? 'teal' : 'purple')}>{swap ? t('Battery swap · {net}', { net: p.swapNet! }) : t('Wall socket 220V')}</span>
        <span className={'d-lbl ' + (unverified ? 'amber' : p.grabPrice !== null ? 'green' : 'grey')}><T>{unverified ? 'Not checked by Grab' : p.grabPrice !== null ? SOURCE_LABEL[p.source] : 'Not a Grab partner'}</T></span>
        <span className={'d-lbl ' + (fits ? 'green' : 'red')}><T>{fits ? 'Fits your EV' : noFitReason(p, prof)}</T></span>
      </div>
      {unverified ? (
        <p className="d-st-note amber">{t('Reported by {n} drivers. Grab has not checked it yet. Call ahead.', { n: p.reports ?? 1 })}</p>
      ) : (
        <div className="d-st-stats">
          <span>
            <b className={p.ready ? 'green' : 'red'}>
              {p.ready}/{p.total}
            </b>
            <small><T>{swap ? 'charged packs ready' : 'sockets free'}</T></small>
          </span>
          <span>
            {p.grabPrice !== null ? (
              <>
                <b className="green"><T>{rate(p.grabPrice)}</T></b>
                <small>
                  <s><T>{rate(p.normalPrice)}</T></s> {unit} <T>· Grab price</T>
                </small>
              </>
            ) : (
              <>
                <b><T>{rate(p.normalPrice)}</T></b>
                <small>{unit} <T>· normal price</T></small>
              </>
            )}
          </span>
        </div>
      )}
      {!unverified && (
        <p className="d-st-note green">
          <T>{CHANNEL[p.source]}</T>. <T>No UnifyCharge link needed.</T>
        </p>
      )}
      <div className="d-job-actions">
        <button className="d-btn ghost" onClick={() => nav.push('help')}>
          <T>Help</T>
        </button>
        <button className="d-btn" onClick={onGo} disabled={!fits || noPack}>
          <T>{!fits ? "Can't charge here" : noPack ? 'No charged packs now' : 'Go'}</T>
        </button>
      </div>
    </div>
  )
}

/* =====================================================================
   "Report a charging spot": drivers add places Grab doesn't know yet.
   The spot stays "Not checked by Grab" until Grab ops verifies it.
   ===================================================================== */
export function ReportSpot({ pos, onClose }: { pos: LatLngTuple; onClose: () => void }) {
  const { t } = useT()
  const [method, setMethod] = useState<'socket' | 'swap'>('socket')
  const [name, setName] = useState('')
  const [sent, setSent] = useState(false)
  return (
    <div className="d-scrim" onClick={onClose}>
      <div className="d-bsheet" role="dialog" aria-label={t('Report a charging spot')} onClick={(e) => e.stopPropagation()}>
        <span className="d-grab" />
        {sent ? (
          <>
            <span className="d-qual-badge">✓</span>
            <h3 className="d-tryh"><T>Thanks. Grab will check this spot.</T></h3>
            <p className="d-muted"><T>It shows on the map as "Not checked by Grab" until then.</T></p>
            <button className="d-btn" onClick={onClose}>
              <T>Done</T>
            </button>
          </>
        ) : (
          <>
            <h3 className="d-tryh"><T>Report a charging spot</T></h3>
            <p className="d-muted"><T>A shop, garage or cabinet where EV motorbikes or tuk-tuks can charge, at your location now.</T></p>
            <div className="d-seg" role="radiogroup" aria-label={t('Type')}>
              {(['socket', 'swap'] as const).map((m) => (
                <button key={m} role="radio" aria-checked={method === m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>
                  <T>{m === 'socket' ? 'Wall socket' : 'Battery swap'}</T>
                </button>
              ))}
            </div>
            <label className="d-field">
              <span className="d-muted"><T>Name of the place (optional)</T></span>
              <input className="d-input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={t('e.g. Sok Café')} />
            </label>
            <button
              className="d-btn"
              onClick={() => {
                reportPoint({ pos, method, name })
                setSent(true)
              }}
            >
              <T>Send to Grab</T>
            </button>
            <button className="d-btn ghost" onClick={onClose}>
              <T>Cancel</T>
            </button>
          </>
        )}
      </div>
    </div>
  )
}

/* =====================================================================
   Charging screen: how this EV charges, and how the Grab price reaches the driver for each way
   ===================================================================== */
const WAYS: Record<Method, { icon: string; title: string; sub: string }> = {
  plug: { icon: 'bolt', title: 'Public chargers (UnifyCharge)', sub: 'Grab price after you link UnifyCharge' },
  swap: { icon: 'battery', title: 'Battery swap', sub: 'Grab price per swap, paid in Grab' },
  socket: { icon: 'plug', title: 'Wall socket: Grab hubs and partner shops', sub: 'Pay by Grab QR at the Grab price' },
}

export function HowYouCharge({ model, profile, onMap }: { model: string; profile: ChargeProfile; onMap: () => void }) {
  const { t } = useT()
  return (
    <section className="d-card d-howcharge">
      <span className="d-muted">{t('Your EV · {model}', { model })}</span>
      <b><T>How your EV charges</T></b>
      <ul>
        {profile.methods.map((m) => (
          <li key={m}>
            <span className={'d-st-ico ' + (m === 'plug' ? 'charge' : m)}>
              <Icon name={WAYS[m].icon} size={18} stroke={2.2} />
            </span>
            <span className="d-row-txt">
              <span className="d-row-title">{m === 'swap' ? t('Battery swap · {net}', { net: profile.swap ?? '' }) : t(WAYS[m].title)}</span>
              <span className="d-row-sub"><T>{WAYS[m].sub}</T></span>
            </span>
          </li>
        ))}
      </ul>
      <button className="d-btn ghost" onClick={onMap}>
        <Icon name="pin" size={18} /> <T>Show places that fit my EV</T>
      </button>
    </section>
  )
}
