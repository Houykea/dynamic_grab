import { T } from '../i18n'
import type { ReactNode } from 'react'
import { LangToggle } from '../i18n'

const P: Record<string, ReactNode> = {
  back: <path d="M15 5l-7 7 7 7" />,
  chevron: <path d="M9 5l7 7-7 7" />,
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01" />
    </>
  ),
  sparkle: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />,
  refresh: <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />,
  home: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />,
  chart: <path d="M5 20V10M12 20V4M19 20v-7" />,
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
  chat: <path d="M5 5h14v10H9l-4 4z" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
    </>
  ),
  diamond: <path d="M6 4h12l3 5-9 11L3 9zM3 9h18M9 4l3 16 3-16" />,
  wallet: (
    <>
      <rect x="3" y="6" width="18" height="14" rx="2" />
      <path d="M3 10h18M16 15h2" />
    </>
  ),
  car: <path d="M5 16V11l2-5h10l2 5v5M3 16h18v3H3zM7 13h.01M17 13h.01" />,
  pin: (
    <>
      <path d="M12 21s-7-6-7-12a7 7 0 0 1 14 0c0 6-7 12-7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </>
  ),
  bolt: <path d="M13 3L5 14h6l-1 7 8-11h-6z" />,
  dots: <path d="M5 12h.01M12 12h.01M19 12h.01" />,
  power: <path d="M12 3v9M7 6a7 7 0 1 0 10 0" />,
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
    </>
  ),
  bulb: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z" />,
  crown: <path d="M4 18h16l1-10-5 4-4-7-4 7-5-4z" />,
  people: (
    <>
      <circle cx="9" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M3 20c.5-3.5 3-5 6-5s5.5 1.5 6 5M15 15c3 0 5 1.5 6 4.5" />
    </>
  ),
  list: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4.5-4.5" />
    </>
  ),
  bank: <path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  history: <path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.5M4 4v4.5h4.5M12 8v4l3 2" />,
  out: <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />,
  leaf: <path d="M5 19C5 10 11 5 20 4c-1 9-6 15-15 15zM5 19l7-7" />,
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  heat: <path d="M12 4v10M9 7h3M9 10h3M12 14a3 3 0 1 0 .01 0" />,
  wrench: <path d="M14.5 5.5a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3l9-9a4 4 0 0 0-2-2zM14.5 5.5L17 3l1 3 3 1-2.5 2.5" />,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
  truck: (
    <>
      <path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="17" cy="18" r="2" />
    </>
  ),
  share: <path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  scan: <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10" />,
  battery: (
    <>
      <rect x="3" y="7" width="16" height="10" rx="2" />
      <path d="M21 10v4M7 10v4M10 10v4" />
    </>
  ),
  gift: <path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  link: <path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" />,
  plug: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M9.5 9v3M14.5 9v3M12 15.5h.01" />
    </>
  ),
}

export function Icon({ name, size = 22, stroke = 1.9 }: { name: string; size?: number; stroke?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {P[name]}
    </svg>
  )
}

export function StatusBar() {
  return (
    <div className="d-status">
      <span>11:30</span>
      <span className="d-status-r">
        <LangToggle />
        <span><T>4G</T></span>
        <span className="d-batt" />
      </span>
    </div>
  )
}

export function TopBar({
  title,
  onBack,
  right,
  center,
}: {
  title: string
  onBack?: () => void
  right?: ReactNode
  center?: boolean
}) {
  return (
    <header className={'d-top' + (center ? ' center' : '')}>
      {onBack && (
        <button className="d-iconbtn" aria-label="Back" onClick={onBack}>
          <Icon name="back" />
        </button>
      )}
      <h1><T>{title}</T></h1>
      <div className="d-top-r">{right}</div>
    </header>
  )
}

export function HelpAi() {
  return (
    <>
      <button className="d-iconbtn" aria-label="Help">
        <Icon name="help" />
      </button>
      <button className="d-iconbtn ai" aria-label="Assistant">
        <Icon name="sparkle" />
      </button>
    </>
  )
}

export type Tab = { key: string; label: string; icon: string; onClick: () => void; badge?: boolean }

export function BottomNav({ tabs, active }: { tabs: Tab[]; active: string }) {
  return (
    <nav className="d-nav">
      {tabs.map((t) => (
        <button key={t.key} className={active === t.key ? 'on' : ''} onClick={t.onClick}>
          <span className="d-nav-ico">
            <Icon name={t.icon} />
            {t.badge && <i className="d-dot" />}
          </span>
          <T>{t.label}</T>
        </button>
      ))}
    </nav>
  )
}

export function ListRow({
  icon,
  title,
  sub,
  right,
  onClick,
  tone,
}: {
  icon?: string
  title: ReactNode
  sub?: ReactNode
  right?: ReactNode
  onClick?: () => void
  tone?: 'green' | 'grey' | 'ev'
}) {
  return (
    <button className="d-row" onClick={onClick}>
      {icon && (
        <span className={'d-row-ico ' + (tone ?? 'grey')}>
          <Icon name={icon} size={20} />
        </span>
      )}
      <span className="d-row-txt">
        <span className="d-row-title">{title}</span>
        {sub && <span className="d-row-sub">{sub}</span>}
      </span>
      {right}
      <span className="d-chev">
        <Icon name="chevron" size={18} />
      </span>
    </button>
  )
}

export function Segmented({
  items,
  value,
  onChange,
}: {
  items: string[]
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="d-seg" role="tablist">
      {items.map((i) => (
        <button key={i} role="tab" aria-selected={value === i} className={value === i ? 'on' : ''} onClick={() => onChange(i)}>
          <T>{i}</T>
        </button>
      ))}
    </div>
  )
}

export function DateStrip({
  days,
  selected,
  onSelect,
}: {
  days: { d: string; n: number }[]
  selected: number
  onSelect: (n: number) => void
}) {
  return (
    <div className="d-dates">
      {days.map((x) => (
        <button key={x.n} className={selected === x.n ? 'on' : ''} onClick={() => onSelect(x.n)}>
          <span><T>{x.d}</T></span>
          <b>{x.n}</b>
        </button>
      ))}
    </div>
  )
}
