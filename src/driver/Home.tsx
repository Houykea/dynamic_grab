import { useState } from 'react'
import type { Nav } from './types'
import { Icon } from './shell'

export default function Home({ nav }: { nav: Nav }) {
  const [online, setOnline] = useState(true)
  const [auto, setAuto] = useState(false)
  const [showHi, setShowHi] = useState(true)
  const [openHi, setOpenHi] = useState(true)
  const [openNews, setOpenNews] = useState(true)

  return (
    <div className="d-home">
      <div className="d-map">
        <MapArt />
        <span className="d-map-tag">Maps</span>
        <button
          className={'d-power' + (online ? ' on' : '')}
          aria-label={online ? 'Go offline' : 'Go online'}
          onClick={() => setOnline(!online)}
        >
          <Icon name="power" size={24} stroke={2.4} />
        </button>
        <span className={'d-online' + (online ? ' on' : '')}>{online ? "You're online" : "You're offline"}</span>
        <button className="d-heat" aria-label="Demand heat map">
          <Icon name="heat" size={20} />
        </button>
      </div>

      <div className="d-sheet">
        <button className={'d-auto' + (auto ? ' on' : '')} onClick={() => setAuto(!auto)}>
          <Icon name="bolt" size={18} />
          <span>{auto ? 'Auto-accept is on' : 'Accept jobs automatically'}</span>
          <span className={'d-switch' + (auto ? ' on' : '')} />
        </button>

        <div className="d-quick">
          {[
            ['car', 'Service types'],
            ['pin', 'My destination'],
            ['bolt', 'Auto-accept'],
            ['dots', 'More'],
          ].map(([i, l]) => (
            <button key={l} onClick={l === 'More' ? () => nav.push('account') : l === 'Auto-accept' ? () => setAuto(!auto) : undefined}>
              <span className="d-quick-ico">
                <Icon name={i} />
              </span>
              {l}
            </button>
          ))}
        </div>

        <Section title="Today's highlights" open={openHi} onToggle={() => setOpenHi(!openHi)}>
          {showHi ? (
            <div className="d-card d-hi">
              <span className="d-emoji" aria-hidden>
                👏
              </span>
              <p>
                Nice! You earned <b>៛2,921</b> more than yesterday.
              </p>
              <div className="d-hi-actions">
                <button className="d-link" onClick={() => nav.push('earnings')}>
                  See earnings
                </button>
                <button className="d-link grey" onClick={() => setShowHi(false)}>
                  Close
                </button>
              </div>
            </div>
          ) : (
            <p className="d-muted">No more highlights today.</p>
          )}
        </Section>

        <Section title="News" open={openNews} onToggle={() => setOpenNews(!openNews)}>
          <button className="d-card d-news ev" onClick={() => nav.push('pledge')}>
            <span className="d-news-ico">
              <Icon name="leaf" />
            </span>
            <span>
              <b>EV Pledge: priority now, EV later</b>
              <span className="d-muted">Still paying your tuk-tuk loan? Pledge today in your Wallet.</span>
            </span>
          </button>
          <div className="d-card d-news">
            <span className="d-news-ico grey">
              <Icon name="bulb" />
            </span>
            <span>
              <b>Rainy afternoon, more requests</b>
              <span className="d-muted">Go online 4–7 PM near Chroy Changvar to earn more.</span>
            </span>
          </div>
        </Section>
      </div>

      <button className="d-fab" aria-label="Assistant">
        <Icon name="sparkle" />
      </button>
    </div>
  )
}

function Section({
  title,
  open,
  onToggle,
  children,
}: {
  title: string
  open: boolean
  onToggle: () => void
  children: React.ReactNode
}) {
  return (
    <section className="d-sec">
      <button className="d-sec-h" onClick={onToggle} aria-expanded={open}>
        {title}
        <span className={'d-caret' + (open ? ' open' : '')}>
          <Icon name="chevron" size={16} />
        </span>
      </button>
      {open && children}
    </section>
  )
}

function MapArt() {
  return (
    <svg className="d-map-svg" viewBox="0 0 390 330" preserveAspectRatio="xMidYMid slice" aria-label="Map of Phnom Penh">
      <rect width="390" height="330" fill="#EEF2EF" />
      <g stroke="#fff" strokeWidth="7" fill="none" strokeLinecap="round">
        <path d="M-10 120 L400 90" />
        <path d="M60 -10 L120 340" />
        <path d="M-10 250 L400 220" />
        <path d="M250 -10 L210 340" />
      </g>
      <g stroke="#E2E8E3" strokeWidth="3" fill="none">
        <path d="M0 180 L390 160M0 60 L390 40M170 0 L150 330M320 0 L300 330M30 300 L380 280" />
      </g>
      <path
        d="M190 -10 C230 60 200 110 240 160 C270 200 260 250 300 340 L360 340 C320 250 330 200 300 150 C270 100 280 50 250 -10 Z"
        fill="#B9D7EA"
      />
      <path d="M300 -10 C320 60 360 100 400 120 L400 -10 Z" fill="#B9D7EA" />
      <g fill="#6C7A71" fontFamily="Inter, sans-serif" fontSize="10" fontWeight="500">
        <text x="250" y="70">Chroy Changvar</text>
        <text x="40" y="160">Sen Sok</text>
        <text x="150" y="215">Daun Penh</text>
        <text x="90" y="285">Chamkar Mon</text>
      </g>
      <circle cx="180" cy="160" r="22" fill="#0B7A45" opacity=".12" />
      <path d="M180 146 l9 22 -9 -5 -9 5z" fill="#0B7A45" />
    </svg>
  )
}
