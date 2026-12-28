import { WithRecord } from '@/screens/auth'
import { LoanFlow } from '@/screens/get-ev'

export default function Page() {
  return (
    <WithRecord>
      <LoanFlow />
    </WithRecord>
  )
}
