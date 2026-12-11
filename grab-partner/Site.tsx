import { useEffect, useState } from 'react'
import { Art, PART_ART, STEP_ART } from './art'
import type { FormEvent, ReactNode } from 'react'
import { linkTo, navigate } from './router'
import { usePortal } from './store'
import { APP_STATUS, CHARGE, LOAN_RATES, ONBOARD_STEPS, TYPE_LABEL, day, fileSize, grabPrice, khr, stepOf } from './data'
import type { Application } from './data'
import { Icon, Logo, Relay } from './ui'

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
        <a href="/partner#makers" onClick={jump('makers')}>Manufacturers</a>
        <a href="/partner#charging" onClick={jump('charging')}>Charging stations</a>
        <a {...linkTo('/partner/status')}>Track an application</a>
        {me ? (
          <a className="gp-btn small light" {...linkTo('/partner/app')}>
            Open portal
          </a>
        ) : (
          <>
            <a {...linkTo('/partner/login')}>Sign in</a>
            <a className="gp-btn small mango" {...linkTo('/partner/apply')}>
              Apply to partner
            </a>
          </>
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
          <a href="/partner#makers" onClick={jump('makers')}>Manufacturers</a>
          <a href="/partner#charging" onClick={jump('charging')}>Charging stations</a>
        </div>
        <div>
          <b>Portal</b>
          <a {...linkTo('/partner/apply')}>Apply to partner</a>
          <a {...linkTo('/partner/status')}>Track an application</a>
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
    body: `Grab sends you pre-qualified drivers with their trip history, rating and average daily earnings. You set the rate between ${LOAN_RATES.min} and ${LOAN_RATES.max}% a year. Repayments come out of the driver's daily Grab earnings and land with you every month.`,
    manage: ['Loan applications with the driver\'s Grab record', 'Affordability check before you approve', 'Daily repayment collection and arrears', 'Monthly remittance statements', 'Promotions for drivers, rolled out by Grab'],
  },
  {
    id: 'makers',
    title: 'Manufacturers',
    img: '/banners/pay_as_you_go.png',
    alt: 'Rent an EV from 5 dollars a day banner in the Grab driver app',
    lead: 'Orders arrive already financed.',
    body: 'Every order in your queue has a bank approval or a Grab rental contract behind it. Prepare the vehicle and record the handover. The driver\'s app switches to EV mode the moment you do.',
    manage: ['Vehicle orders from approval to handover', 'Warranty claims from partner centres', 'Stock by model', 'Promotions for drivers, rolled out by Grab'],
  },
  {
    id: 'charging',
    title: 'Charging stations',
    img: '/banners/charging.png',
    alt: 'Save on charging banner in the Grab driver app',
    lead: 'Drivers who charge every day.',
    body: `Drivers link their account once and pay the Grab price at your charger: ${khr(grabPrice)} instead of ${khr(CHARGE.publicPrice)} per kWh. Grab pays back its share of the discount each month. Your login stays yours; Grab never sees the driver's password.`,
    manage: ['Linked driver accounts', 'Sessions priced at the Grab rate', 'Station status shown on the driver map', 'Discount settlement with Grab', 'Promotions for drivers, rolled out by Grab'],
  },
]

export function SiteHome() {
  const { db } = usePortal()
  const live = db.partners.filter((p) => p.type !== 'admin')
  return (
    <SitePage>
      <section className="gp-hero">
        <div className="gp-wrap">
          <h1 className="gp-hero-title">
            Every Grab driver who goes electric passes through four hands.
          </h1>
          <div className="gp-hero-row">
            <p className="gp-hero-lede">
              Grab finds the driver. A bank finances the EV. A maker hands it over. A charging network keeps it moving.
              This is where partners do their part and see the whole driver journey.
            </p>
            <p className="gp-hero-scope">
              We start with tuk-tuks, the drivers who spend most on fuel. Then motos and cars, with the same steps.
            </p>
            <div className="gp-hero-cta">
              <a className="gp-btn mango" {...linkTo('/partner/apply')}>
                Apply to partner
              </a>
              <a className="gp-btn ghost-light" {...linkTo('/partner/login')}>
                Sign in to the portal
              </a>
            </div>
          </div>
          <figure className="gp-hero-relay">
            <Relay drivers={db.drivers} dark />
            <figcaption>Drivers at each step right now. Each dot is a driver.</figcaption>
          </figure>
        </div>
      </section>

      <section className="gp-partners-strip" aria-label="Partners in the programme">
        <div className="gp-wrap">
          <span>Working with</span>
          {live.map((p) => (
            <b key={p.id}>{p.name}</b>
          ))}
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

      <section className="gp-onboard">
        <div className="gp-wrap">
          <h2>How new partners join</h2>
          <ol className="gp-steps">
            {ONBOARD_STEPS.map((s, i) => (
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
          <h2>Bring your offer to Grab drivers</h2>
          <p>Tell us what you offer and how many drivers you can serve. We reply within three working days.</p>
          <a className="gp-btn dark" {...linkTo('/partner/apply')}>
            Apply to partner
          </a>
        </div>
      </section>
    </SitePage>
  )
}

/* ---------------- apply ---------------- */
type Form = Pick<Application, 'company' | 'type' | 'contact' | 'email' | 'phone' | 'offer' | 'volume'>
const EMPTY: Form = { company: '', type: 'bank', contact: '', email: '', phone: '', offer: '', volume: '' }

const TYPE_HINT = {
  bank: { offer: 'e.g. EV loans, 24–48 months, 6–9% a year', volume: 'e.g. 150 loans a month' },
  oem: { offer: 'e.g. Electric tuk-tuks, 7 kWh battery, 2-year warranty', volume: 'e.g. 60 vehicles a month' },
  charging: { offer: 'e.g. AC Type 2 chargers at malls and markets', volume: 'e.g. 25 stations in Phnom Penh' },
} as const

export function SiteApply() {
  const { mutate } = usePortal()
  const [f, setF] = useState<Form>(EMPTY)
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({})
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const err: typeof errors = {}
    if (!f.company.trim()) err.company = 'Enter your company name'
    if (!f.contact.trim()) err.contact = 'Enter a contact name'
    if (!/^\S+@\S+\.\S+$/.test(f.email)) err.email = 'Enter an email like name@company.com'
    if (f.phone.replace(/\D/g, '').length < 8) err.phone = 'Enter a phone number with at least 8 digits'
    if (f.offer.trim().length < 10) err.offer = 'Describe your offer in a sentence or two'
    setErrors(err)
    if (Object.keys(err).length) return
    const ref = 'GP-' + String(24800 + Math.floor(Math.random() * 9000))
    mutate((db) => {
      db.applications.unshift({ ...f, ref, submittedAt: new Date().toISOString(), status: 'pending', notes: [] })
    }, 'Application sent')
    navigate('/partner/status/' + ref)
  }

  const field = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="gp-field">
      <span>{label}</span>
      <input value={f[k]} onChange={set(k)} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <em>{errors[k]}</em>}
    </label>
  )

  return (
    <SitePage>
      <section className="gp-formpage">
        <div className="gp-wrap gp-formpage-grid">
          <div className="gp-formpage-intro">
            <h1>Apply to partner with Grab</h1>
            <p>Grab reviews every application and calls you to talk it through. You'll get a reference number to track it.</p>
            <ol className="gp-mini-steps">
              {ONBOARD_STEPS.map((s) => (
                <li key={s.id}>{s.label}</li>
              ))}
            </ol>
          </div>
          <form className="gp-form" onSubmit={submit} noValidate>
            <fieldset className="gp-typepick">
              <legend>What kind of partner are you?</legend>
              {(['bank', 'oem', 'charging'] as const).map((t) => (
                <label key={t} className={f.type === t ? 'on' : ''}>
                  <input type="radio" name="type" checked={f.type === t} onChange={() => setF((x) => ({ ...x, type: t }))} />
                  <Icon name={t === 'bank' ? 'bank' : t === 'oem' ? 'car' : 'bolt'} />
                  <b>{TYPE_LABEL[t]}</b>
                </label>
              ))}
            </fieldset>
            {field('company', 'Company name', { autoComplete: 'organization' })}
            <div className="gp-two">
              {field('contact', 'Contact name', { autoComplete: 'name' })}
              {field('phone', 'Phone', { type: 'tel', autoComplete: 'tel', placeholder: '+855' })}
            </div>
            {field('email', 'Work email', { type: 'email', autoComplete: 'email' })}
            <label className="gp-field">
              <span>What would you offer Grab drivers?</span>
              <textarea rows={3} value={f.offer} onChange={set('offer')} placeholder={TYPE_HINT[f.type].offer} aria-invalid={!!errors.offer} />
              {errors.offer && <em>{errors.offer}</em>}
            </label>
            {field('volume', 'How many drivers can you serve?', { placeholder: TYPE_HINT[f.type].volume })}
            <button className="gp-btn" type="submit">
              Send application
            </button>
            <p className="gp-fine">By sending, you agree that Grab may contact you about the EV programme.</p>
          </form>
        </div>
      </section>
    </SitePage>
  )
}

/* ---------------- status ---------------- */
const STATUS_TEXT = {
  pending: 'Grab is reviewing your application. Someone from the partnership team will call you to discuss it.',
  qualified: 'Good news: you qualify. Grab is preparing your partnership contract.',
  not_qualified: 'Grab has decided not to go ahead for now. Your contact at Grab will explain why.',
  active: 'Your contract is uploaded and you are an active partner. Sign in to the portal to send your first promotion.',
}

export function SiteStatus({ refId }: { refId?: string }) {
  const { db } = usePortal()
  const [q, setQ] = useState(refId ?? '')
  const app = refId ? db.applications.find((a) => a.ref.toLowerCase() === refId.toLowerCase()) : undefined

  if (!app)
    return (
      <SitePage>
        <section className="gp-formpage">
          <div className="gp-wrap gp-narrow">
            <h1>Track your application</h1>
            {refId && <p className="gp-error">No application found for {refId}. Check the reference you got when you applied.</p>}
            <form
              className="gp-form inline"
              onSubmit={(e) => {
                e.preventDefault()
                if (q.trim()) navigate('/partner/status/' + q.trim().toUpperCase())
              }}
            >
              <label className="gp-field">
                <span>Reference number</span>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="GP-24790" />
              </label>
              <button className="gp-btn">Track</button>
            </form>
            <p className="gp-fine">Your reference number is in the email we sent when you applied.</p>
          </div>
        </section>
      </SitePage>
    )

  const at = stepOf(app.status)
  const stopped = app.status === 'not_qualified'
  return (
    <SitePage>
      <section className="gp-formpage">
        <div className="gp-wrap gp-narrow">
          <p className="gp-ref">Reference {app.ref}</p>
          <h1>{app.company}</h1>
          <p>
            {TYPE_LABEL[app.type]} application, sent {day(app.submittedAt)}. <b>{APP_STATUS[app.status]}.</b>
          </p>
          <p className={stopped ? 'gp-error' : 'gp-note'}>{STATUS_TEXT[app.status]}</p>

          <ol className="gp-track">
            {ONBOARD_STEPS.map((s, i) => {
              const state = i < at || app.status === 'active' ? 'done' : i === at && !stopped ? 'now' : i === at ? 'stopped' : 'next'
              return (
                <li key={s.id} className={state}>
                  <span className="gp-track-dot">{state === 'done' ? <Icon name="check" size={14} /> : state === 'stopped' ? <Icon name="close" size={14} /> : i + 1}</span>
                  <div>
                    <b>{s.label}</b>
                    <p>{s.text}</p>
                    {s.id === 'contract' && app.contract && (
                      <p className="gp-file">
                        <Icon name="file" size={16} /> {app.contract.name} <small>{fileSize(app.contract.size)}, uploaded {day(app.contract.uploadedAt)}</small>
                      </p>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
          {app.status === 'active' && (
            <a className="gp-btn" {...linkTo('/partner/login')}>
              Sign in as {app.email}
            </a>
          )}
        </div>
      </section>
    </SitePage>
  )
}

/* ---------------- login ---------------- */
export function SiteLogin() {
  const { db, signIn } = usePortal()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')

  const go = (id: string) => {
    signIn(id)
    navigate('/partner/app')
  }
  // Demo deep link: /partner/login?as=p-mcb signs straight in, e.g. /partner/login?as=p-uc&to=sessions
  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const id = q.get('as')
    if (id && db.partners.some((p) => p.id === id)) {
      signIn(id)
      navigate('/partner/app/' + (q.get('to') ?? ''), { replace: true })
    }
  }, [signIn, db.partners])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const p = db.partners.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() || x.email.split('@')[1] === email.split('@')[1])
    if (!p || !pw) return setErr('That email and password don’t match a partner account. Use a demo account below.')
    go(p.id)
  }

  return (
    <SitePage>
      <section className="gp-formpage">
        <div className="gp-wrap gp-login">
          <form className="gp-form" onSubmit={submit} noValidate>
            <h1>Sign in</h1>
            <label className="gp-field">
              <span>Work email</span>
              <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="gp-field">
              <span>Password</span>
              <input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            </label>
            {err && <p className="gp-error">{err}</p>}
            <button className="gp-btn" type="submit">
              Sign in
            </button>
          </form>
          <div className="gp-demo">
            <h2>Saved accounts</h2>
            <p>Accounts signed in on this device.</p>
            <ul>
              {db.partners.map((p) => (
                <li key={p.id}>
                  <button onClick={() => go(p.id)}>
                    <span className={'gp-org ' + p.type}>{p.initials}</span>
                    <span>
                      <b>{p.name}</b>
                      <small>{TYPE_LABEL[p.type]}</small>
                    </span>
                    <Icon name="arrow" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </SitePage>
  )
}
