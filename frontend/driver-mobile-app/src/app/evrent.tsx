import { WithRecord } from '@/screens/auth'
import { RentFlow } from '@/screens/get-ev'

export default function Page() {
  return (
    <WithRecord>
      <RentFlow />
    </WithRecord>
  )
}
