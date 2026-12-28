import { WithRecord } from '@/screens/auth'
import { LoanDetail } from '@/screens/loans'

export default function Page() {
  return (
    <WithRecord>
      <LoanDetail />
    </WithRecord>
  )
}
