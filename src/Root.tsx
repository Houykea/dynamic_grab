import { LangProvider } from './i18n'
import DriverApp from './driver/DriverApp.tsx'
import PartnerApp from './partner/PartnerApp.tsx'
import CustomerApp from './customer/CustomerApp.tsx'
import DemoApp from './demo/DemoApp.tsx'
import { usePath } from './router'

/** /partner/* is the partner portal website, /customer the rider app mockup, /demo the lifecycle demo; everything else is the driver app. */
export default function Root() {
  const path = usePath()
  if (path === '/partner' || path.startsWith('/partner/')) return <PartnerApp />
  if (path === '/customer' || path === '/customer/') return <CustomerApp />
  if (path === '/demo' || path === '/demo/') return <DemoApp />
  return (
    <LangProvider>
      <DriverApp />
    </LangProvider>
  )
}
