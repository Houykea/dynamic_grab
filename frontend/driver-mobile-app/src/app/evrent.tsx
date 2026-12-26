import { CheckedOnly } from '@/screens/auth'
import { RentFlow } from '@/screens/get-ev'

export default function Page() {
  return (
    <CheckedOnly way="rent">
      <RentFlow />
    </CheckedOnly>
  )
}
