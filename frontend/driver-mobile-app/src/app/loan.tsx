import { CheckedOnly } from '@/screens/auth'
import { LoanDetail } from '@/screens/loans'

export default function Page() {
  return (
    <CheckedOnly way="loan">
      <LoanDetail />
    </CheckedOnly>
  )
}
