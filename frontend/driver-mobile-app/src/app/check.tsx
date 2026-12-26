import { Redirect } from 'expo-router'
import { CheckedOnly } from '@/screens/auth'

/** Grab's check of the driver. Once it is done, on to the loans and rentals. */
export default function Page() {
  return (
    <CheckedOnly>
      <Redirect href="/tryev" />
    </CheckedOnly>
  )
}
