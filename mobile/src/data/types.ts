export type Route =
  | 'home'
  | 'earnings'
  | 'history'
  | 'incentives'
  | 'wallet'
  | 'credit'
  | 'cash'
  | 'cashout'
  | 'topup'
  | 'txns'
  | 'inbox'
  | 'bookings'
  | 'account'
  | 'offer'
  | 'tryev'
  | 'apply'
  | 'smartloan'
  | 'paycheck'
  // EV driver side
  | 'evwelcome'
  | 'charging'
  | 'uclink'
  | 'ucapp'
  | 'ucadd'
  | 'help'
  | 'warranty'
  | 'invite'
  // help, reading and chat
  | 'support'
  | 'assistant'
  | 'settings'
  | 'article'
  | 'message'
  | 'chats'
  | 'chat'
  | 'topupother'

export type OfferId = 'rent' | 'loan' | 'charge'

export type Nav = {
  push: (r: Route) => void
  pop: () => void
  reset: (r: Route) => void
  offer: (id: OfferId) => void
  apply: (id: 'rent' | 'loan') => void
  partner: (id: string) => void
  loan: (id: string, term: number) => void
  makerOffer: (id: string, plan: 'rent' | 'rtb') => void
}

export type Wallets = { credit: number; cash: number }

export const riel = (n: number) => '៛' + Math.round(n).toLocaleString('en-US')

/** Which driver app the driver sees: petrol (LPG) side or EV side after the EV is approved. */
export type Mode = 'petrol' | 'ev'
