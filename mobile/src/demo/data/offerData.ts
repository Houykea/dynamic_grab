import type { OfferId } from './types'

export type Offer = {
  id: OfferId
  /** One line under the title on the offer page */
  intro?: string
  /** How it works, in three steps */
  steps?: string[]
  title: string
  points: string[]
  cta: string
}

// Order follows the petrol driver's objections: vehicle cost → financing → running cost.
export const OFFERS: Offer[] = [
  {
    id: 'rent',
    title: 'Rent an EV',
    intro: 'Rent from an EV company Grab works with. No loan, no big payment to start.',
    points: ['Start driving electric without buying', 'Your Grab trips help you qualify', 'No loan and no bank'],
    steps: ['Ask Grab to check you', 'Pick an EV and send your request', 'Pick up your EV and start driving'],
    cta: 'See rentals that fit you',
  },
  {
    id: 'loan',
    title: 'EV loan',
    intro: 'Buy your own EV with a loan from a bank or microfinance Grab works with.',
    points: ['The EV is yours', 'Your Grab trips count as proof of income', 'You pay a little each day'],
    steps: ['Ask Grab to check you', 'Pick a loan and send your request', 'The bank decides, then you pick up your EV'],
    cta: 'See loans that fit you',
  },
  {
    id: 'charge',
    title: 'Save on charging',
    points: ['15% off at partner stations', 'Pay from your Cash Wallet', 'Charge while you take a break'],
    cta: 'Find a station',
  },
]

export const offerById = (id: OfferId) => OFFERS.find((o) => o.id === id)!
