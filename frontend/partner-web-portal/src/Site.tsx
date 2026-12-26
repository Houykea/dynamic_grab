import { useState } from 'react'
import type { ReactNode } from 'react'
import { LEG_ART, PART_ART, STEP_ART } from './art'
import { linkTo, navigate } from './router'
import { usePortal } from './store'
import { LEGS } from './data'
import { Art, Icon, Logo } from './ui'
import { DRIVER_APP_URL } from './onboard'

/* ---------------- shared chrome ---------------- */
function SiteHeader() {
  const { session } = usePortal()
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
        {session ? (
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
          <p>For banks and EV makers that work with Grab in Cambodia.</p>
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
          <a href={DRIVER_APP_URL}>Open the driver app</a>
        </div>
      </div>
      <p className="gp-wrap gp-fine">© 2026 Grab EV Partners · Phnom Penh, Cambodia</p>
    </footer>
  )
}

export function SitePage({ children }: { children: ReactNode }) {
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
    title: 'Banks',
    img: import.meta.env.BASE_URL + 'banners/smart_loan.png',
    alt: 'EV Smart Loan banner in the Grab driver app',
    lead: 'Lend to drivers with real earnings.',
    body: 'Drivers ask for a loan in the Grab app. You see their trips, rating and earnings, then say yes or no.',
    manage: ['The loans you offer', 'Loan requests, with what the driver earns', 'Your answer: yes or no', 'Payments from drivers'],
  },
  {
    id: 'makers',
    title: 'EV makers',
    img: import.meta.env.BASE_URL + 'banners/pay_as_you_go.png',
    alt: 'Rent an EV from 5 dollars a day banner in the Grab driver app',
    lead: 'Get orders that are ready to go.',
    body: 'Drivers rent or buy your EVs in the Grab app. You get the EV ready and give it to the driver.',
    manage: ['Your EVs, prices and rent', 'Rent requests: yes or no', 'Orders, until the driver gets the EV', 'How many EVs you have'],
  },
]

/** How a bank or EV maker joins: Grab registers them, they connect through the API. */
const JOIN = [
  { id: 'talk', label: 'Sign the contract', who: 'You', text: 'Agree with Grab what you will offer drivers.' },
  { id: 'register', label: 'Grab adds you', who: 'Grab', text: 'Grab sends you a link to join.' },
  { id: 'sandbox', label: 'Test it', who: 'You', text: 'Read the documentation and build in the sandbox.' },
  { id: 'live', label: 'Start', who: 'Grab', text: 'Grab checks, and drivers can see your offers.' },
]

export function SiteHome() {
  const { session } = usePortal()
  const enter = session ? { to: '/partner/app', label: 'Open the portal' } : { to: '/partner/login', label: 'Sign in to the portal' }
  return (
    <SitePage>
      <section className="gp-hero">
        <div className="gp-wrap">
          <h1 className="gp-hero-title">
            Three partners help every driver get an EV.
          </h1>
          <div className="gp-hero-row">
            <p className="gp-hero-lede">
              Grab finds the driver. A bank gives the loan. An EV maker gives the EV.
              You can follow every step here.
            </p>
            <p className="gp-hero-scope">
              We start with tuk-tuks, then motos and cars.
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
          <ol className="gp-hero-legs" aria-label="How it works">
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
          <p>First time? Open the link Grab sent you.</p>
          <a className="gp-btn dark" {...linkTo(enter.to)}>
            {enter.label}
          </a>
        </div>
      </section>
    </SitePage>
  )
}

