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
  | 'pledge'
  | 'offer'
  | 'tryev'
  | 'paycheck'

export type OfferId = 'trade' | 'rent' | 'loan' | 'charge' | 'own'

export type Nav = {
  push: (r: Route) => void
  pop: () => void
  reset: (r: Route) => void
  offer: (id: OfferId) => void
}

export type Stage = 1 | 2 | 3

export type PledgeState = {
  stage: Stage
  agreed: boolean
  pot: number
  months: number
  plan: number
  approved: boolean
}

export const PLEDGE_MONTHS = 18

export const initialPledge: PledgeState = {
  stage: 1,
  agreed: false,
  pot: 12.4,
  months: PLEDGE_MONTHS,
  plan: 4,
  approved: false,
}

export type Wallets = { credit: number; cash: number }

export const riel = (n: number) => '៛' + Math.round(n).toLocaleString('en-US')
