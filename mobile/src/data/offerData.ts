import type { OfferId } from './types'

export type Offer = {
  id: OfferId
  /** One line under the title on the offer page */
  intro?: string
  /** How it works, in three steps */
  steps?: string[]
  img: string
  alt: string
  title: string
  points: string[]
  cta: string
  done: string
}

// Order follows the petrol driver's objections: vehicle cost → financing → running cost.
export const OFFERS: Offer[] = [
  {
    id: 'rent',
    img: '/banners/pay_as_you_go.png',
    alt: 'Rent an EV from a Grab rental partner',
    title: 'Rent an EV',
    intro: 'Rent from an EV company Grab works with. No loan, no big payment to start.',
    points: ['Start driving electric without buying', 'Your Grab trips help you qualify', 'Charge at the Grab price at Charge+', 'Daily EV rewards from Grab'],
    steps: ['Make your Grab income report in the app', 'Send it to a rental partner you choose', 'Pick up your EV and start driving'],
    cta: 'See rental partners',
    done: "You're on the list. We'll message you when an EV is ready to pick up.",
  },
  {
    id: 'loan',
    img: '/banners/smart_loan.png',
    alt: 'Own your EV with a loan from a Grab lending partner',
    title: 'EV loan',
    intro: 'Buy your own EV with a loan from a bank or microfinance Grab works with.',
    points: ['The EV is yours', 'Your Grab trips count as proof of income', 'Charge at the Grab price at Charge+', 'Grab benefits stay after it is paid off'],
    steps: ['Make your Grab income report in the app', 'Send it to a lender you choose', 'The lender decides, then you pick up your EV'],
    cta: 'See lenders',
    done: 'Request sent. A bank partner will share your rate in the Inbox.',
  },
  {
    id: 'charge',
    img: '/banners/charging.png',
    alt: 'Save 15 percent on EV charging at partner stations',
    title: 'Save on charging',
    points: ['15% off at partner stations', 'Pay from your Cash Wallet', 'Charge while you take a break'],
    cta: 'Find a station',
    done: 'You get this price once you drive an EV. We saved your interest.',
  },
]

export const offerById = (id: OfferId) => OFFERS.find((o) => o.id === id)!
