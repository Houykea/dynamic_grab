import type { OfferKey } from './types'
import { livePromoOffers } from '../promoFeed'

export type Offer = {
  id: OfferKey
  img: string
  alt: string
  title: string
  points: string[]
  cta: string
  done: string
}

// Order follows the petrol driver's objections: vehicle cost → risk → financing → running cost.
// Second path on the "Try out EV" page (not in the Home carousel)
export const OWN_OFFER: Offer = {
  id: 'own',
  img: '/banners/own_as_you_drive.png',
  alt: 'Trade-in with Grab: own as you drive, 5.26 dollars a day, yours in 4 years',
  title: 'Own as you drive',
  points: ['Trade in your LPG tuk-tuk, $0 down', '$5.26 a day from your earnings', 'The EV is yours after 4 years'],
  cta: 'Start owning',
  done: "Thanks! We'll call you within 2 days to value your tuk-tuk.",
}

export const OFFERS: Offer[] = [
  {
    id: 'trade',
    img: '/banners/trade_in.png',
    alt: 'Trade-in with Grab: swap your LPG tuk-tuk for an EV, $0 down',
    title: 'Trade in your LPG tuk-tuk',
    points: ['Your old tuk-tuk covers the deposit', '$0 down on a new EV', 'Free vehicle check at a Grab hub'],
    cta: 'Value my tuk-tuk',
    done: "Thanks! We'll call you within 2 days to book a free check.",
  },
  {
    id: 'rent',
    img: '/banners/pay_as_you_go.png',
    alt: 'Pay-as-you-go: rent an EV from $5 a day',
    title: 'Rent an EV, pay as you go',
    points: ['From $5 a day, no deposit', 'No loan, stop anytime', 'Charging and service included'],
    cta: 'Start renting',
    done: "You're on the list. We'll message you when an EV is ready to pick up.",
  },
  {
    id: 'loan',
    img: '/banners/smart_loan.png',
    alt: 'EV Smart Loan with Grab bank partners, 5 to 10 percent a year',
    title: 'EV Smart Loan',
    points: ['5–10% interest a year', 'Pay daily from your earnings', 'With Grab bank partners'],
    cta: 'Check my rate',
    done: 'Request sent. A bank partner will share your rate in the Inbox.',
  },
  {
    id: 'charge',
    img: '/banners/charging.png',
    alt: 'Save 10 to 20 percent on EV charging at partner stations',
    title: 'Save on charging',
    points: ['10–20% off at partner stations', 'Pay from your Cash Wallet', 'Charge while you take a break'],
    cta: 'Find a station',
    done: 'Station list coming soon. We saved your interest.',
  },
]

// Partner promotions come from the portal; if one was stopped while open, fall back to the first offer
export const offerById = (id: OfferKey) => [...OFFERS, OWN_OFFER, ...livePromoOffers()].find((o) => o.id === id) ?? OFFERS[0]
