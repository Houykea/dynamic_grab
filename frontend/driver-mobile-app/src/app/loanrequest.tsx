import { WithRecord } from '@/screens/auth'
import { LoanRequest } from '@/screens/loan-request'

export default function Page() {
  return (
    <WithRecord>
      <LoanRequest />
    </WithRecord>
  )
}
