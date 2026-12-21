import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { LEG_ART, PART_ART, STEP_ART } from './art'
import { linkTo, navigate } from '../router'
import { usePortal } from './store'
import { LEGS, LOAN_RATES, TYPE_LABEL } from './data'
import type { Partner } from './data'
import { Art, Icon, Logo } from './ui'
import { StartDemo } from './DemoGuide'
import { DEMO, DEMO_STEPS } from './demo'
import { STATUS_LABEL, statusOf } from './onboard'

/* ---------------- shared chrome ---------------- */
function SiteHeader() {
  const { me } = usePortal()
  const [open, setOpen] = useState(false)
  return (
    <header className="gp-site-head">
      <a {...linkTo('/partner')} className="gp-brandlink" aria-label="Grab EV Partners home">
        <Logo light />
      </a>
      <button className="gp-iconbtn gp-menu-btn" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="menu" />
      </button>
      <nav className={'gp-site-nav' + (open ? ' open' : '')} onClick={() => setOpen(false)}>
        <a href="/partner#banks" onClick={jump('banks')}>Banks</a>
        <a href="/partner#makers" onClick={jump('makers')}>EV makers</a>
        <a href="/partner#join" onClick={jump('join')}>How to join</a>
        {me ? (
          <a className="gp-btn small light" {...linkTo('/partner/app')}>
            Open portal
          </a>
        ) : (
          <a className="gp-btn small mango" {...linkTo('/partner/login')}>
            Sign in
          </a>
        )}
      </nav>
    </header>
  )
}

/** Same-page anchor that also works when coming from another portal page. */
function jump(id: string) {
  return (e: React.MouseEvent) => {
    e.preventDefault()
    if (location.pathname !== '/partner') navigate('/partner')
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }))
  }
}

function SiteFoot() {
  return (
    <footer className="gp-site-foot">
      <div className="gp-wrap gp-foot-grid">
        <div>
          <Logo light />
          <p>The partner side of Grab's EV programme for drivers in Cambodia.</p>
        </div>
        <div>
          <b>Partners</b>
          <a href="/partner#banks" onClick={jump('banks')}>Banks</a>
          <a href="/partner#makers" onClick={jump('makers')}>EV makers</a>
          <a href="/partner#join" onClick={jump('join')}>How to join</a>
        </div>
        <div>
          <b>Portal</b>
          <a {...linkTo('/partner/login')}>Sign in</a>
        </div>
        <div>
          <b>Drivers</b>
          <a href="/">Open the driver app</a>
        </div>
      </div>
      <p className="gp-wrap gp-fine">© 2026 Grab EV Partners · Phnom Penh, Cambodia</p>
    </footer>
  )
}

function SitePage({ children }: { children: ReactNode }) {
  return (
    <div className="gp-site">
      <SiteHeader />
      <main>{children}</main>
      <SiteFoot />
    </div>
  )
}

/* ---------------- home ---------------- */
const PARTS = [
  {
    id: 'banks',
    title: 'Banks and microfinance',
    img: '/banners/smart_loan.png',
    alt: 'EV Smart Loan banner in the Grab driver app',
    lead: 'Lend to drivers you can see earning.',
    body: `A driver who buys an EV can ask for a loan in the Grab app. Grab sends you the application with their trip history, rating and average daily earnings, with the driver's consent. You set the rate, from about ${LOAN_RATES.min} to ${LOAN_RATES.max}% a year, decide, and pay the seller.`,
    manage: ['Your loan products, sent to Grab through the API', 'Loan applications with the driver\'s Grab record', 'Approve or decline from your own system', 'The payout date of every loan you approve'],
  },
  {
    id: 'makers',
    title: 'EV makers',
    img: '/banners/pay_as_you_go.png',
    alt: 'Rent an EV from 5 dollars a day banner in the Grab driver app',
    lead: 'Orders arrive already financed.',
    body: 'Drivers rent or buy your EVs in the Grab app, paying cash or with a bank loan. Every order reaches you with the payment settled or the loan paid out. Prepare the vehicle and record the handover; the driver\'s app switches to EV mode the moment you do.',
    manage: ['Your models, prices and rent, sent to Grab through the API', 'Rental requests, to approve or decline', 'Orders, from bank approval to handover', 'Stock by model'],
  },
]

/** How a bank or EV maker joins: Grab registers them, they connect through the API. */
const JOIN = [
  { id: 'talk', label: 'Sign the contract', who: 'You', text: 'Agree your offer for drivers with Grab’s partnerships team.' },
  { id: 'register', label: 'Grab registers you', who: 'Grab', text: 'Grab registers your company and sends your team an invite link.' },
  { id: 'sandbox', label: 'Test in the sandbox', who: 'You', text: 'Accept the invite, take your test API key, read the docs and pass the sandbox checks.' },
  { id: 'live', label: 'Go live', who: 'Grab', text: 'Grab reviews your tests and offer, then issues your production key.' },
]

export function SiteHome() {
  const { me } = usePortal()
  const enter = me ? { to: '/partner/app', label: 'Open the portal' } : { to: '/partner/login', label: 'Sign in to the portal' }
  return (
    <SitePage>
      <section className="gp-hero">
        <div className="gp-wrap">
          <h1 className="gp-hero-title">
            Every Grab driver who goes electric passes through three hands.
          </h1>
          <div className="gp-hero-row">
            <p className="gp-hero-lede">
              Grab finds the driver. A bank finances the EV. A maker hands it over.
              Banks and EV makers connect to Grab through one API, and see the whole driver journey here.
            </p>
            <p className="gp-hero-scope">
              We start with tuk-tuks, the drivers who spend most on fuel. Then motos and cars, with the same steps.
            </p>
            <div className="gp-hero-cta">
              <a className="gp-btn mango" {...linkTo(enter.to)}>
                {enter.label}
              </a>
              <a className="gp-btn ghost-light" href="/partner#join" onClick={jump('join')}>
                How to join
              </a>
            </div>
          </div>
          <ol className="gp-hero-legs" aria-label="The driver's journey">
            {LEGS.map((l) => (
              <li key={l.id}>
                <Art name={LEG_ART[l.id]} size={44} />
                <b>{l.label}</b>
                <span>{l.verb}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {PARTS.map((p, i) => (
        <section key={p.id} id={p.id} className={'gp-part' + (i % 2 ? ' flip' : '')}>
          <div className="gp-wrap gp-part-grid">
            <figure className="gp-part-fig">
              <img src={p.img} alt={p.alt} loading="lazy" />
              <figcaption>What drivers see in the Grab app</figcaption>
            </figure>
            <div className="gp-part-text">
              <h2 className="gp-part-title">
                <Art name={PART_ART[p.id]} size={52} />
                {p.title}
              </h2>
              <p className="gp-part-lead">{p.lead}</p>
              <p>{p.body}</p>
              <h3>In the portal you manage</h3>
              <ul className="gp-checks">
                {p.manage.map((m) => (
                  <li key={m}>
                    <Icon name="check" size={16} />
                    {m}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ))}

      <section className="gp-onboard" id="join">
        <div className="gp-wrap">
          <h2>How new partners join</h2>
          <ol className="gp-steps">
            {JOIN.map((s, i) => (
              <li key={s.id}>
                <span className="gp-step-n">{i + 1}</span>
                <Art name={STEP_ART[s.id]} size={56} />
                <b>{s.label}</b>
                <p>{s.text}</p>
                <small>{s.who === 'You' ? 'Your team' : 'Grab'}</small>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="gp-cta-band">
        <div className="gp-wrap">
          <h2>Already invited by Grab?</h2>
          <p>Open the link in your invite the first time. After that, sign in here.</p>
          <a className="gp-btn dark" {...linkTo(enter.to)}>
            {enter.label}
          </a>
        </div>
      </section>
    </SitePage>
  )
}

/* ---------------- login ---------------- */
/** Accounts grouped by what they do. */
const GROUPS: { title: string; text: string; match: (p: Partner) => boolean }[] = [
  { title: 'Grab', text: 'Register partners, approve go-live, follow every driver', match: (p) => p.type === 'admin' },
  { title: 'Banks', text: 'Decide on driver loans and follow the EVs', match: (p) => p.type === 'bank' && statusOf(p) === 'live' },
  { title: 'EV makers', text: 'Prepare vehicles and hand them over', match: (p) => p.type === 'oem' && statusOf(p) === 'live' },
  { title: 'Still joining', text: 'Test the API and ask to go live', match: (p) => statusOf(p) === 'sandbox' || statusOf(p) === 'golive_requested' },
]

export function SiteLogin() {
  const { db, signIn } = usePortal()
  const go = (id: string) => {
    signIn(id)
    navigate('/partner/app')
  }
  // Deep link: /partner/login?as=p-mcb signs straight in, e.g. /partner/login?as=p-hattha&to=docs
  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const id = q.get('as')
    if (id && db.partners.some((p) => p.id === id)) {
      signIn(id)
      navigate('/partner/app/' + (q.get('to') ?? ''), { replace: true })
    }
  }, [signIn, db.partners])

  return (
    <SitePage>
      <section className="gp-formpage">
        <div className="gp-wrap gp-login one">
          <div className="gp-demo">
            <h1>Choose an account</h1>
            <p>Pick the company you work for to open its portal.</p>
            {DEMO && (
              <div className="gp-demo-start">
                <span>
                  <b>Guided demo</b>
                  <small>The whole story in {DEMO_STEPS.length} steps. It switches accounts for you and resets the sample data.</small>
                </span>
                <StartDemo>
                  Start <Icon name="arrow" size={17} />
                </StartDemo>
              </div>
            )}
            {GROUPS.map((g) => {
              const list = db.partners.filter(g.match)
              if (!list.length) return null
              return (
                <section key={g.title} aria-label={g.title}>
                  <h2>{g.title}</h2>
                  <p>{g.text}</p>
                  <ul>
                    {list.map((p) => (
                      <li key={p.id}>
                        <button onClick={() => go(p.id)}>
                          <span className={'gp-org ' + p.type}>{p.initials}</span>
                          <span>
                            <b>{p.name}</b>
                            <small>{statusOf(p) === 'live' ? TYPE_LABEL[p.type] : `${TYPE_LABEL[p.type]}, ${STATUS_LABEL[statusOf(p)].toLowerCase()}`}</small>
                          </span>
                          <Icon name="arrow" size={18} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        </div>
      </section>
    </SitePage>
  )
}
