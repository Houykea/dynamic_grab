import { CheckedOnly } from '@/screens/auth'
import { SmartLoan } from '@/screens/loans'

export default function Page() {
  return (
    <CheckedOnly>
      <SmartLoan />
    </CheckedOnly>
  )
}
