import { riel } from './types'
import { EV_EXTRA_PER_TRIP } from './ev'

function Bar({ label, value, max, tone }: { label: string; value: number; max: number; tone: 'lpg' | 'ev' }) {
  return (
    <div className={'d-bar ' + tone}>
      <span className="d-bar-l">{label}</span>
      <span className="d-bar-track">
        <span className="d-bar-fill" style={{ width: `${(value / max) * 100}%` }} />
      </span>
      <span className="d-bar-v">{riel(value)}</span>
    </div>
  )
}

/** The driver's own earnings replayed with an EV: one big delta + two bars. */
export default function EVCompare({ kept, trips, title = 'With an EV today' }: { kept: number; trips: number; title?: string }) {
  const extra = trips * EV_EXTRA_PER_TRIP
  return (
    <div className="d-evcmp" aria-label={`${title}: you could have kept ${riel(extra)} more`}>
      <div className="d-evcmp-h">
        <span>{title}</span>
        <b className="d-evcmp-delta">+{riel(extra)}</b>
      </div>
      <Bar label="LPG" value={kept} max={kept + extra} tone="lpg" />
      <Bar label="EV" value={kept + extra} max={kept + extra} tone="ev" />
      <span className="d-evcmp-note">
        {trips} trips × {riel(EV_EXTRA_PER_TRIP)} saved on energy · estimate
      </span>
    </div>
  )
}

/** Small per-trip hint shown under a trip amount. */
export function EVTripHint() {
  return <span className="d-evtrip">+{riel(EV_EXTRA_PER_TRIP)} EV</span>
}
