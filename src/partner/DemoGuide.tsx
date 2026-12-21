import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { navigate, usePath } from '../router'
import { usePortal } from './store'
import { DEMO_STEPS, resolveTo, setDemo, useDemo } from './demo'
import { Icon } from './ui'

/** Starts the story from fresh sample data, so it always plays the same way. */
export function StartDemo({ className = 'gp-btn', children }: { className?: string; children: ReactNode }) {
  const { reset, signIn } = usePortal()
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        reset()
        setDemo({ step: 0, startedAt: new Date().toISOString() })
        signIn('p-grab')
        navigate(DEMO_STEPS[0].to as string)
      }}
    >
      {children}
    </button>
  )
}

/** The bar at the bottom while the guided demo runs. Next also switches account and opens the right page. */
export function DemoGuide() {
  const demo = useDemo()
  const path = usePath()
  const { db, me, signIn, signOut } = usePortal()

  useEffect(() => {
    document.body.classList.toggle('gp-demo-on', !!demo)
    return () => document.body.classList.remove('gp-demo-on')
  }, [demo])
  if (!demo) return null

  const { step, startedAt } = demo
  const s = DEMO_STEPS[step]
  const done = s.done?.(db, startedAt)
  const todo = !!s.done && !done
  const last = step === DEMO_STEPS.length - 1
  const to = resolveTo(s, db, startedAt)
  // On the invite page nobody is signed in yet
  const lost = (!to.startsWith('/partner/invite/') && me?.id !== s.as(db, startedAt)) || !path.startsWith(to.split('?')[0])

  const go = (n: number) => {
    const next = DEMO_STEPS[n]
    const to = resolveTo(next, db, startedAt)
    setDemo({ step: n, startedAt })
    // The invite page is opened signed out, like a link from an email
    if (to.startsWith('/partner/invite/')) signOut()
    else signIn(next.as(db, startedAt))
    navigate(to)
  }

  return (
    <aside className="gp-guide" aria-label="Guided demo">
      <div className="gp-guide-in">
        <ol className="gp-guide-dots">
          {DEMO_STEPS.map((x, i) => (
            <li key={x.title}>
              <button
                className={i < step ? 'past' : i === step ? 'now' : ''}
                aria-current={i === step ? 'step' : undefined}
                aria-label={`Step ${i + 1}: ${x.title}`}
                title={x.title}
                onClick={() => go(i)}
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
        <div className="gp-guide-text" aria-live="polite">
          <b>
            <span>{s.who}</span> {s.title}
          </b>
          <p>{done ? 'Done. Go to the next step.' : typeof s.hint === 'string' ? s.hint : s.hint(db, startedAt)}</p>
        </div>
        <div className="gp-guide-act">
          {lost && !done && (
            <button className="gp-btn small outline" onClick={() => go(step)}>
              Back to this step
            </button>
          )}
          <button className={'gp-btn small' + (todo ? ' outline' : '')} onClick={() => (last ? setDemo(null) : go(step + 1))}>
            {last ? 'Finish' : todo ? 'Skip' : 'Next'}
            {!last && <Icon name="arrow" size={15} />}
          </button>
          <button className="gp-iconbtn" aria-label="Close the guided demo" title="Close the guided demo" onClick={() => setDemo(null)}>
            <Icon name="close" size={17} />
          </button>
        </div>
      </div>
    </aside>
  )
}
