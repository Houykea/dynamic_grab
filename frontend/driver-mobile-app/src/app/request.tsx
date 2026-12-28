import { WithRecord } from '@/screens/auth'
import { RequestStatus } from '@/screens/loans'

export default function Page() {
  return (
    <WithRecord>
      <RequestStatus />
    </WithRecord>
  )
}
