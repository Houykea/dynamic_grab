import { useEffect } from 'react'
import { usePath } from './router'
import { PortalProvider } from './store'
import { SiteApply, SiteHome, SiteLogin, SiteStatus } from './Site'
import Console from './Console'
import { SiteInvite } from './sections/Developers'
import './partner.css'

/**
 * Grab EV partner portal, served under /partner.
 *   /partner              public website
 *   /partner/apply        partner application
 *   /partner/status/:ref  application tracker
 *   /partner/login        sign in (demo accounts)
 *   /partner/invite/:token partner invited by Grab sets a password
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
    case 'apply':
      page = <SiteApply />
      break
    case 'status':
      page = <SiteStatus key={parts[1] ?? ''} refId={parts[1]} />
      break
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
  return <PortalProvider>{page}</PortalProvider>
}
