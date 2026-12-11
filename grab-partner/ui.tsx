import { useEffect } from 'react'
import { Art, LEG_ART, statArt } from './art'
import type { ReactNode } from 'react'
import { LEGS, STAGE_LABEL } from './data'
import type { Driver, Stage } from './data'

const P: Record<string, ReactNode> = {
  grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  people: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20c.5-3.5 3-5 6-5s5.5 1.5 6 5M16 5.5a3 3 0 0 1 0 5.5M18 15c2 .6 3 2.3 3.3 5" />
    </>
  ),
  bank: <path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18" />,
  car: (
    <>
      <path d="M4 16V11l2.5-5h11L20 11v5H4zM4 11h16" />
      <circle cx="7.5" cy="17" r="1.8" />
      <circle cx="16.5" cy="17" r="1.8" />
    </>
  ),
  bolt: <path d="M13 3L5 14h6l-1 7 8-11h-6z" />,
  swap: <path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />,
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  box: <path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10" />,
  pin: (
    <>
      <path d="M12 21s-7-6-7-12a7 7 0 0 1 14 0c0 6-7 12-7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </>
  ),
  receipt: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3" />,
  megaphone: <path d="M4 10v4h3l7 4V6L7 10zM18 9a4 4 0 0 1 0 6" />,
  plug: <path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4" />,
  team: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c.7-3.8 3.5-6 7-6s6.3 2.2 7 6" />
    </>
  ),
  inbox: <path d="M4 13l2.5-8h11L20 13v6H4zM4 13h5l1 2h4l1-2h5" />,
  file: <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6" />,
  out: <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4.5-4.5" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  copy: <path d="M9 9h10v11H9zM5 15V4h10" />,
  refresh: <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  star: <path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" />,
  chart: <path d="M5 20V10M12 20V4M19 20v-7" />,
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
}

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {P[name]}
    </svg>
  )
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className={'gp-logo' + (light ? ' light' : '')}>
      <span className="gp-logo-mark" aria-hidden>
        <Icon name="bolt" size={16} />
      </span>
      Grab <b>EV Partners</b>
    </span>
  )
}

type Tone = 'green' | 'amber' | 'red' | 'grey' | 'blue'

const STAGE_TONE: Record<Stage, Tone> = {
  lead: 'blue',
  bank_review: 'amber',
  declined: 'red',
  ordered: 'amber',
  prep: 'amber',
  ready: 'blue',
  active: 'green',
  linked: 'green',
}

export function Badge({ tone = 'grey', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={'gp-badge ' + tone}>{children}</span>
}

export const StageBadge = ({ stage }: { stage: Stage }) => <Badge tone={STAGE_TONE[stage]}>{STAGE_LABEL[stage]}</Badge>

const STATUS_TONE: Record<string, Tone> = {
  live: 'green', paid: 'green', approved: 'green', done: 'green', valued: 'green',
  pending: 'amber', open: 'amber', draft: 'grey', confirmed: 'blue', onboarding: 'amber', inspection: 'blue', requested: 'amber',
  rejected: 'red', ended: 'grey', paused: 'grey',
}
export const StatusBadge = ({ s }: { s: string }) => <Badge tone={STATUS_TONE[s] ?? 'grey'}>{s[0].toUpperCase() + s.slice(1)}</Badge>

export function Stat({ label, value, note, tone }: { label: string; value: ReactNode; note?: ReactNode; tone?: 'up' | 'warn' }) {
  const art = statArt(label)
  return (
    <div className="gp-stat">
      {art && <Art name={art} size={44} />}
      <span className="gp-stat-label">{label}</span>
      <span className="gp-stat-value">{value}</span>
      {note && <span className={'gp-stat-note ' + (tone ?? '')}>{note}</span>}
    </div>
  )
}

export function PageHead({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="gp-pagehead">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {actions && <div className="gp-pagehead-actions">{actions}</div>}
    </header>
  )
}

export function Panel({ title, action, children, flush }: { title?: ReactNode; action?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className={'gp-panel' + (flush ? ' flush' : '')}>
      {(title || action) && (
        <div className="gp-panel-head">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="gp-empty">
      <b>{title}</b>
      {children && <p>{children}</p>}
    </div>
  )
}

export function Drawer({ title, sub, onClose, children, footer }: { title: string; sub?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="gp-scrim" onClick={onClose}>
      <aside className="gp-drawer" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className="gp-drawer-head">
          <div>
            <h2>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <button className="gp-iconbtn" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>
        <div className="gp-drawer-body">{children}</div>
        {footer && <footer className="gp-drawer-foot">{footer}</footer>}
      </aside>
    </div>
  )
}

export function Timeline({ events }: { events: Driver['events'] }) {
  return (
    <ol className="gp-timeline">
      {[...events].reverse().map((e, i) => (
        <li key={i}>
          <span className="gp-tl-by">{e.by}</span>
          <span className="gp-tl-text">{e.text}</span>
          <time>{new Date(e.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
        </li>
      ))}
    </ol>
  )
}

export function DriverCell({ d }: { d: Driver }) {
  return (
    <span className="gp-person">
      <span className="gp-avatar" aria-hidden>
        {d.name
          .split(' ')
          .map((w) => w[0])
          .join('')}
      </span>
      <span>
        <b>{d.name}</b>
        <small>
          {d.id}, {d.area}
        </small>
      </span>
    </span>
  )
}

/**
 * The relay: the driver's journey split into the legs each partner carries.
 * Each dot is one driver currently on that leg.
 */
export function Relay({
  drivers,
  dark = false,
  mine,
  onLeg,
}: {
  drivers: Driver[]
  dark?: boolean
  mine?: string
  onLeg?: (leg: string) => void
}) {
  let dotIndex = 0
  return (
    <div className={'gp-relay' + (dark ? ' dark' : '')}>
      {LEGS.map((leg, i) => {
        const on = drivers.filter((d) => leg.stages.includes(d.stage))
        const Tag = onLeg ? 'button' : 'div'
        return (
          <Tag
            key={leg.id}
            className={'gp-leg' + (mine === leg.owner ? ' mine' : '')}
            onClick={onLeg ? () => onLeg(leg.id) : undefined}
            {...(onLeg ? { type: 'button' as const } : {})}
          >
            <Art name={LEG_ART[leg.id]} size={40} />
            <span className="gp-leg-step">Step {i + 1}</span>
            <span className="gp-leg-name">{leg.label}</span>
            <span className="gp-leg-count">{on.length}</span>
            <span className="gp-leg-verb">{leg.verb}</span>
            <span className="gp-leg-dots" aria-hidden>
              {on.map((d) => (
                <i key={d.id} style={{ '--i': dotIndex++ } as React.CSSProperties} title={d.name} />
              ))}
            </span>
          </Tag>
        )
      })}
    </div>
  )
}
