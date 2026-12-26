import { CheckedOnly } from '@/screens/auth'
import { LoanRequest } from '@/screens/loan-request'

export default function Page() {
  return (
    <CheckedOnly way="loan">
      <LoanRequest />
    </CheckedOnly>
  )
}
