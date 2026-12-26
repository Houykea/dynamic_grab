import { CheckedOnly } from '@/screens/auth'
import { OfferDetail } from '@/screens/loans'

export default function Page() {
  return (
    <CheckedOnly way="rent">
      <OfferDetail />
    </CheckedOnly>
  )
}
