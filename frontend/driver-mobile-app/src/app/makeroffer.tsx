import { WithRecord } from '@/screens/auth'
import { OfferDetail } from '@/screens/loans'

export default function Page() {
  return (
    <WithRecord>
      <OfferDetail />
    </WithRecord>
  )
}
