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
  // operator side (demo): UnifyCharge CPO Portal and a roaming network's back office
  | 'cpo'
  | 'roamops'

export type OfferId = 'trade' | 'rent' | 'loan' | 'charge' | 'own'
/** A partner promotion rolled out from the partner portal (see src/promoFeed.ts). */
export type PromoId = `promo:${string}`
export type OfferKey = OfferId | PromoId

export type Nav = {
  push: (r: Route) => void
  pop: () => void
  reset: (r: Route) => void
  offer: (id: OfferKey) => void
}

export type Wallets = { credit: number; cash: number }

export const riel = (n: number) => '៛' + Math.round(n).toLocaleString('en-US')

/** Which driver app the driver sees: petrol (LPG) side or EV side after the EV is approved. */
export type Mode = 'petrol' | 'ev'
