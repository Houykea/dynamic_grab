import { T } from '../i18n'
import { useEffect, useState } from 'react'
import type { Ride } from './rides'
import { riel } from './types'
import { Icon } from './shell'

export type Phase = 'idle' | 'offer' | 'toPickup' | 'atPickup' | 'toDrop' | 'atDrop'

const OFFER_SECONDS = 15

/** New ride request: the fare is the hero, two big choices, a visible countdown. */
export function JobOffer({ ride, onAccept, onDecline }: { ride: Ride; onAccept: () => void; onDecline: () => void }) {
  const [left, setLeft] = useState(OFFER_SECONDS)
  useEffect(() => {
    if (left <= 0) {
      onDecline()
      return
    }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [left, onDecline])

  const C = 2 * Math.PI * 18
  return (
    <div className="d-job" role="dialog" aria-label="New ride request">
      <div className="d-job-h">
        <span className="d-job-kind">
          <Icon name="car" size={16} /> <T>New ride request</T>
        </span>
        <span className="d-timer" aria-label={`${left} seconds left`}>
          <svg viewBox="0 0 44 44" width="44" height="44">
            <circle cx="22" cy="22" r="18" fill="none" stroke="#DDE5DF" strokeWidth="4" />
            <circle
              cx="22"
              cy="22"
              r="18"
              fill="none"
              stroke="#0B7A45"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - left / OFFER_SECONDS)}
              transform="rotate(-90 22 22)"
              style={{ transition: 'stroke-dashoffset 1s linear' }}
            />
          </svg>
          <b>{left}</b>
        </span>
      </div>

      <div className="d-job-fare">
        <b><T>{riel(ride.fare)}</T></b>
        <span className="d-pill"><T>{ride.pay}</T></span>
      </div>
      <span className="d-muted">
        {ride.km} <T>km · about</T> {ride.mins} <T>min ·</T> <T>{ride.passenger}</T> ★ <T>{ride.rating.toFixed(1)}</T>
      </span>

      <ol className="d-stops">
        <li className="pickup">
          <span className="d-stop-dot" />
          <span>
            <b><T>{ride.pickup.name}</T></b>
            <small><T>Pickup · 2 min away</T></small>
          </span>
        </li>
        <li className="dropoff">
          <span className="d-stop-dot" />
          <span>
            <b><T>{ride.dropoff.name}</T></b>
            <small><T>Drop-off</T></small>
          </span>
        </li>
      </ol>

      <div className="d-job-actions">
        <button className="d-btn ghost" onClick={onDecline}>
          <T>Decline</T>
        </button>
        <button className="d-btn" onClick={onAccept}>
          <T>Accept</T>
        </button>
      </div>
    </div>
  )
}

/** In-trip panel: one status line, one progress bar, one big action. */
export function TripPanel({
  ride,
  phase,
  driveMs,
  onStart,
  onComplete,
}: {
  ride: Ride
  phase: Phase
  driveMs: number
  onStart: () => void
  onComplete: () => void
}) {
  const steps = ['Pickup', 'Drop-off', 'Paid']
  const stepIdx = phase === 'toPickup' || phase === 'atPickup' ? 0 : 1
  const moving = phase === 'toPickup' || phase === 'toDrop'
  const copy = {
    toPickup: [`Picking up ${ride.passenger}`, `${ride.pickup.name} · on the way`],
    atPickup: ["You've arrived", `${ride.passenger} is coming to you at ${ride.pickup.name}`],
    toDrop: [`To ${ride.dropoff.name}`, `${ride.passenger} on board · ${ride.km} km`],
    atDrop: ["You've arrived", `${ride.dropoff.name} · ask ${ride.passenger} to check belongings`],
  }[phase as 'toPickup' | 'atPickup' | 'toDrop' | 'atDrop']

  return (
    <div className="d-trip-panel" role="region" aria-label="Current trip" aria-live="polite">
      <ol className="d-steps">
        {steps.map((s, k) => (
          <li key={s} className={k < stepIdx ? 'done' : k === stepIdx ? 'on' : ''}>
            <span>{k < stepIdx ? '✓' : k + 1}</span>
            <T>{s}</T>
          </li>
        ))}
      </ol>

      <div className="d-trip-h">
        <span className="d-avatar sm"><T>{ride.passenger[0]}</T></span>
        <span className="d-row-txt">
          <span className="d-row-title"><T>{copy[0]}</T></span>
          <span className="d-row-sub"><T>{copy[1]}</T></span>
        </span>
        <button className="d-iconbtn round" aria-label={`Chat with ${ride.passenger}`}>
          <Icon name="chat" size={18} />
        </button>
      </div>

      <div className="d-trip-bar">
        <span key={phase} className={moving ? 'run' : 'full'} style={{ animationDuration: `${driveMs}ms` }} />
      </div>

      {phase === 'atPickup' && (
        <button className="d-btn" onClick={onStart}>
          <T>{ride.passenger}</T> <T>is on board · Start trip</T>
        </button>
      )}
      {phase === 'atDrop' && (
        <button className="d-btn" onClick={onComplete}>
          <T>Complete trip ·</T> <T>{riel(ride.fare)}</T>
        </button>
      )}
      {moving && (
        <button className="d-btn" disabled>
          <T>{phase === 'toPickup' ? 'Driving to pickup…' : 'Driving to drop-off…'}</T>
        </button>
      )}
    </div>
  )
}
