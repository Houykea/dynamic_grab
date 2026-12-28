import { CheckedOnly } from '@/screens/auth'
import { RequestStatus } from '@/screens/loans'

export default function Page() {
  return (
    <CheckedOnly>
      <RequestStatus />
    </CheckedOnly>
  )
}
