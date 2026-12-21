import { useEffect, useState } from 'react'
import { resetDemo } from '../ev-hub-shared/actions.js'
// The same partner portal as the Grab website (src/partner): onboarding, dashboards and the guided demo
import GrabPartner from '../src/partner/PartnerApp.tsx'

import { navigate } from '../src/router'

// Grab's website, Grab's partner onboarding and one dashboard per partner (banks and manufacturers only)
const VIEWS = {
  site: 'Grab website',
  demo: 'Guided demo',
  grab: 'Grab · Onboarding',
  bank: 'Bank · ABA',
  maker: 'Maker · Oinion',
}
// Where each switch opens in the Grab & partners pages (demo sign-in, no password)
const PAGES = {
  site: '/partner',
  demo: '/partner/login',
  grab: '/partner/login?as=p-grab&to=onboarding',
  bank: '/partner/login?as=p-aba&to=dashboard',
  maker: '/partner/login?as=p-oinion&to=dashboard',
}
const fromHash = () => (location.hash.slice(1) in VIEWS ? location.hash.slice(1) : 'site')

export default function App() {
  const [view, setView] = useState(fromHash)
  const [run, setRun] = useState(0)
  const open = (key) => {
    setView(key)
    if (PAGES[key]) navigate(PAGES[key])
    else location.hash = key
  }
  useEffect(() => {
    const onHash = () => location.hash && setView(fromHash())
    addEventListener('hashchange', onHash)
    // opened with a switch in the address (e.g. #bank): go to that page
    if (PAGES[fromHash()] && location.hash) navigate(PAGES[fromHash()], { replace: true })
    return () => removeEventListener('hashchange', onHash)
  }, [])
  return (
    <>
      {/* For the presenter only: it is not part of any product */}
      <div className="demobar">
        <span>View</span>
        <nav>
          {Object.entries(VIEWS).map(([key, label]) => (
            <a
              key={key}
              href={'#' + key}
              className={view === key ? 'on' : ''}
              onClick={(e) => {
                e.preventDefault()
                open(key)
              }}
            >
              {label}
            </a>
          ))}
        </nav>
        <button
          onClick={() => {
            resetDemo()
            // the partner portal's guided demo starts again from the account picker
            localStorage.removeItem('gp-demo')
            setRun((n) => n + 1)
          }}
        >
          Reset
        </button>
      </div>
      {/* Hidden, not removed, so each screen keeps its place while you switch */}
      <main key={run}>
        {/* Same pages and flow as the Grab website (src/partner), in this demo's look */}
        <div className="grab">
          <GrabPartner />
        </div>
      </main>
    </>
  )
}
