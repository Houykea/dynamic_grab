import { CheckedOnly } from '@/screens/auth'
import { LoanFlow } from '@/screens/get-ev'

export default function Page() {
  return (
    <CheckedOnly way="loan">
      <LoanFlow />
    </CheckedOnly>
  )
}
