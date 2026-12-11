import { LangProvider } from './i18n'
import DriverApp from './driver/DriverApp.tsx'
import PartnerApp from './partner/PartnerApp.tsx'
import { usePath } from './router'

/** /partner/* is the partner portal website; everything else is the driver app. */
export default function Root() {
  const path = usePath()
  if (path === '/partner' || path.startsWith('/partner/')) return <PartnerApp />
  return (
    <LangProvider>
      <DriverApp />
    </LangProvider>
  )
}
