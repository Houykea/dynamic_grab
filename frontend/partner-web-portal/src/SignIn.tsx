/** Signing in to the portal, and opening an account from an invite. */
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { linkTo, navigate } from './router'
import { SitePage } from './Site'
import { usePortal } from './store'
import { server } from './api'
import type { Session } from './api'
import { useSend } from './useApi'
import { ErrorLine } from './sections/ApiUi'
import { Logo } from './ui'

export function SiteLogin() {
  const { session, signIn } = usePortal()
  const { busy, error, send } = useSend()
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  useEffect(() => {
    if (session) navigate('/partner/app', { replace: true })
  }, [session])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    send(async () => signIn((await server<{ me: Session }>('/login', { login, password })).me))
  }
  return (
    <SitePage>
      <section className="gp-formpage">
        <form className="gp-form si-card" onSubmit={submit}>
          <div>
            <h1>Sign in</h1>
            <p className="gp-fine">For banks, EV makers and Grab staff.</p>
          </div>
          <label className="gp-field">
            <span>Work email</span>
            <input type="email" autoComplete="username" required value={login} onChange={(e) => setLogin(e.target.value)} />
          </label>
          <label className="gp-field">
            <span>Password</span>
            <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <ErrorLine>{error}</ErrorLine>
          <button className="gp-btn" disabled={busy}>
            {busy ? 'Signing in' : 'Sign in'}
          </button>
          <p className="gp-fine">First time? Open the link from Grab. Forgot your password? Ask Grab.</p>
        </form>
      </section>
    </SitePage>
  )
}

type Invite = { state: 'unknown' | 'expired' | 'accepted' } | { state: 'open'; name: string; type: string; contact: string; email: string; expires: string }

/** The partner accepts the invite with a password, then lands on the documentation, to read the rules before testing. */
export function SiteInvite({ token = '' }: { token?: string }) {
  const { session, me, signIn, signOut } = usePortal()
  const { busy, error, setError, send } = useSend()
  const [invite, setInvite] = useState<Invite | null>(null)
  const [failed, setFailed] = useState(false)
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  useEffect(() => {
    server<Invite>('/invite?token=' + encodeURIComponent(token)).then(
      (i) => {
        setInvite(i)
        if (i.state === 'open') setName(i.contact)
      },
      () => setFailed(true),
    )
  }, [token])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (password !== again) return setError('The two passwords are not the same.')
    send(async () => {
      signIn((await server<{ me: Session }>('/invite', { token, name, password })).me)
      navigate('/partner/app/docs')
    })
  }
  if ((!invite && !failed) || session === undefined) return null
  // All tabs share one sign-in, so this link never uses the account that is signed in now
  const now = session && (session.role === 'grab' ? 'Grab staff' : (me?.name ?? session.name))
  return (
    <div className="gp-site gp-ob-invite">
      <main className="gp-form">
        <Logo />
        {!invite ? (
          <>
            <h1>The server is not answering</h1>
            <p className="gp-fine">Open this link again in a moment.</p>
          </>
        ) : invite.state === 'accepted' ? (
          <>
            <h1>You already used this link</h1>
            <p className="gp-fine">{now ? `You're signed in as ${now}.` : 'Sign in to continue.'}</p>
            {now && (
              <a className="gp-btn" {...linkTo('/partner/app')}>
                Open the portal as {now}
              </a>
            )}
            <button className={now ? 'gp-btn outline' : 'gp-btn'} onClick={() => signOut().then(() => navigate('/partner/login'))}>
              {now ? 'Sign out and use another account' : 'Go to sign in'}
            </button>
          </>
        ) : invite.state !== 'open' ? (
          <>
            <h1>{invite.state === 'expired' ? 'This link is too old' : 'Invite not found'}</h1>
            <p className="gp-fine">Ask Grab for a new link.</p>
          </>
        ) : now ? (
          <>
            <h1>Set up {invite.name}</h1>
            <p className="gp-fine">
              You're signed in as {now}. Sign out to set up this {invite.type === 'bank' ? 'bank' : 'EV maker'} account.
            </p>
            <button className="gp-btn" onClick={() => signOut()}>
              Sign out and continue
            </button>
            <p className="gp-fine">To stay signed in as {now}, open this link in a private window instead.</p>
          </>
        ) : (
          <>
            <h1>Welcome, {invite.name}</h1>
            <p className="gp-fine">Choose a password to start.</p>
            <form className="gp-form plain" onSubmit={submit}>
              <label className="gp-field">
                <span>Work email</span>
                <input type="email" autoComplete="username" value={invite.email} readOnly />
              </label>
              <label className="gp-field">
                <span>Your name</span>
                <input autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label className="gp-field">
                <span>Password</span>
                <input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
                <small>8 characters or more</small>
              </label>
              <label className="gp-field">
                <span>Password again</span>
                <input type="password" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} />
              </label>
              <ErrorLine>{error}</ErrorLine>
              <button className="gp-btn" disabled={busy}>
                Start
              </button>
            </form>
          </>
        )}
      </main>
    </div>
  )
}
