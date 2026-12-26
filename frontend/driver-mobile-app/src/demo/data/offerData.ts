import type { OfferId } from './types'

export type Offer = {
  id: OfferId
  title: string
  points: string[]
  cta: string
}

export const OFFERS: Offer[] = [
  {
    id: 'charge',
    title: 'Save on charging',
    points: ['15% off at partner stations', 'Pay from your Cash Wallet', 'Charge while you take a break'],
    cta: 'Find a station',
  },
]

export const offerById = (id: OfferId) => OFFERS.find((o) => o.id === id)!
