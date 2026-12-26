import { Redirect } from 'expo-router'

/** The old address of the loan tab. Loans and rentals are under Try out EV now. */
export default function Page() {
  return <Redirect href="/tryev" />
}
