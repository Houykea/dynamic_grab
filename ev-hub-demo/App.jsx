import { useEffect, useState } from 'react'
import { resetDemo } from '../ev-hub-shared/actions.js'
import GrabPartner from '../grab-partner/PartnerApp.tsx'

import { navigate } from '../grab-partner/router'

// Grab's website, Grab's partner management and one dashboard per partner
const VIEWS = {
  site: 'Grab website',
  grab: 'Grab · Manage partners',
  bank: 'Bank · ABA',
  maker: 'Maker · ONiON',
  charge: 'Charging · Charge+',
}
// Where each switch opens in the Grab & partners pages (demo sign-in, no password)
const PAGES = {
  site: '/partner',
  grab: '/partner/login?as=p-grab&to=overview',
  bank: '/partner/login?as=p-aba&to=overview',
  maker: '/partner/login?as=p-oinion&to=overview',
  charge: '/partner/login?as=p-uc&to=overview',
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
