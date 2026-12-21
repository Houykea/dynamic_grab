import { useEffect } from 'react'
import { usePath } from '../router'
import { PortalProvider } from './store'
import { SiteHome, SiteLogin } from './Site'
import Console from './Console'
import { DemoGuide } from './DemoGuide'
import { DEMO } from './demo'
import { SiteInvite } from './sections/Developers'
import './partner.css'

/**
 * Grab EV partner portal, served under /partner.
 *   /partner              public website
 *   /partner/login        choose an account
 *   /partner/invite/:token partner invited by Grab accepts the invite
 *   /partner/app/:section partner console
 */
export default function PartnerApp() {
  const path = usePath()
  const parts = path.replace(/\/+$/, '').split('/').slice(2) // after "/partner"

  const inConsole = parts[0] === 'app'
  useEffect(() => {
    document.title = inConsole ? 'Partner portal | Grab EV Partners' : 'Grab EV Partners'
    document.documentElement.lang = 'en'
  }, [inConsole])

  let page
  switch (parts[0]) {
    case 'login':
      page = <SiteLogin />
      break
    case 'invite':
      page = <SiteInvite key={parts[1] ?? ''} token={parts[1]} />
      break
    case 'app':
      page = <Console section={parts[1] ?? 'overview'} />
      break
    default:
      page = <SiteHome />
  }
  return (
    <PortalProvider>
      {page}
      {DEMO && <DemoGuide />}
    </PortalProvider>
  )
}
