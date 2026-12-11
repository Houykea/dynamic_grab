// Possible partners for each way to get an EV. Real companies from public news and websites,
// but none has agreed to anything: each one is "potential, not confirmed".
// The web demo has the same list in ev-hub-shared/partners.js: change both together.
import type { Way } from './plans'

/** The three kinds of EV Grab drivers use: 2-wheel, 3-wheel, 4-wheel. */
export type EvType = 'moto' | 'tuktuk' | 'car'
export const EV_TYPES: { id: EvType; label: string; model: string }[] = [
  { id: 'moto', label: 'Moto', model: 'm-moto' },
  { id: 'tuktuk', label: 'Tuk-tuk', model: 'm-tuk' },
  { id: 'car', label: 'Car', model: 'm-dolphin' },
]

/** Where the list is shown: rent, loan, where to buy, or groups that help. */
export type Kind = Way | 'buy' | 'support'

export type Partner = {
  id: string
  /** Which EVs this partner is for */
  types: EvType[]
  name: string
  /** Badge instead of a logo: initials on a colour (no real logos are used) */
  badge: [initials: string, color: string]
  kind: string
  offer: string
  note?: string
  contact: string
  /** What the driver gets, only from what the sources say */
  benefits: string[]
  /** Search words for the map: an address when we have one */
  map: string
  website?: string
  source: string
}

export const PARTNERS: Record<Way, Partner[]> = {
  rent: [
    {
      id: 'onion',
    types: ['tuktuk'],
    badge: ['ON', '#0E7C66'],
    name: 'ONiON Mobility',
      kind: 'EV tuk-tuk maker, Phnom Penh',
      offer: 'Makes the ONiON T1 e-tuk-tuk (about $4,000–5,000) and has leased e-tuk-tuks to ride-hailing drivers.',
      note: 'Some drivers reported battery and repair problems. Ask about service before you sign.',
      contact: '18th floor, No. 176, Street 63, BKK1, Phnom Penh',
      benefits: ['Based in Phnom Penh', 'Makes its own EV tuk-tuk, the ONiON T1', 'Has leased e-tuk-tuks to ride-hailing drivers before', 'No LPG to buy: you charge the battery'],
    map: 'ONiON Mobility, Street 63, BKK1, Phnom Penh',
    source: 'https://cambodianess.com/article/electric-tuk-tuk-sales-fail-to-soar',
    },
    {
      id: 'ezgo',
    types: ['tuktuk'],
    badge: ['EZ', '#C2410C'],
    name: 'EZ Go',
      kind: 'Tuk-tuk rental, Phnom Penh',
      offer: 'Rents tuk-tuks to drivers for $7 a day. Its tuk-tuks run on LPG today, so it would need to add EVs.',
      contact: 'Contact details not found yet',
      benefits: ['Rent by the day, about $7', 'No big payment up front', 'Already rents tuk-tuks to drivers'],
    map: 'EZ Go tuk-tuk rental, Phnom Penh',
    source: 'https://vodenglish.news/?p=29876',
    },
  ],
  loan: [
    {
      id: 'amk',
    types: ['moto', 'tuktuk'],
    badge: ['AMK', '#1D4F91'],
    name: 'AMK Microfinance',
      kind: 'Microfinance, 150+ branches',
      offer: 'Lends for electric motorbikes and three-wheelers, with green funding from Symbiotics (2023).',
      contact: 'Any AMK branch',
      website: 'https://www.amkcambodia.com',
      benefits: ['Loans for electric motorbikes and three-wheelers', 'More than 150 branches, also outside Phnom Penh', 'Has green funding for EV loans (2023)'],
    map: 'AMK Microfinance, Phnom Penh',
    source: 'https://symbioticsgroup.com/symbiotics-green-loan-amk-cambodia/',
    },
    {
      id: 'cimb',
    types: ['car'],
    badge: ['CIMB', '#B91C1C'],
    name: 'CIMB Bank Cambodia',
      kind: 'Bank',
      offer: 'Has an auto loan for hybrid and electric vehicles.',
      contact: 'CIMB branches in Phnom Penh',
      website: 'https://www.cimbbank.com.kh/en/personal/day-to-day-banking/financing/auto-loan/auto-loan-for-ev.html',
      benefits: ['A car loan made for hybrid and electric vehicles', 'Apply at a branch in Phnom Penh'],
    map: 'CIMB Bank, Phnom Penh',
    source: 'https://www.cimbbank.com.kh/en/personal/day-to-day-banking/financing/auto-loan/auto-loan-for-ev.html',
    },
    {
      id: 'acleda',
    types: ['moto'],
    badge: ['AC', '#1E3A8A'],
    name: 'ACLEDA Bank',
      kind: 'Bank',
      offer: 'Has offered lower-interest loans for electric bikes with a vehicle partner.',
      contact: 'Any ACLEDA branch',
      website: 'https://www.acledabank.com.kh',
      benefits: ['Has given lower interest for electric bikes before', 'Branches all over Cambodia'],
    map: 'ACLEDA Bank, Phnom Penh',
    source: 'https://www.phnompenhpost.com/post-weekend/bank-offering-discounted-loans-green-e-bikes',
    },
  ],
}

/** Groups working on EV tuk-tuks who could help, but do not rent or lend to drivers themselves. */
export const SUPPORTERS: Partner[] = [
  {
    id: 'adb',
    types: ['tuktuk'],
    badge: ['ADB', '#0369A1'],
    name: 'Asian Development Bank',
    kind: 'Development bank',
    offer: 'Exploring help for tuk-tuk drivers to switch to EVs, with the Cambodian government.',
    contact: 'ADB Cambodia office, Phnom Penh',
    benefits: ['Works with the government on help for drivers who switch', 'Could fund cheaper EV loans in the future'],
    map: 'Asian Development Bank Cambodia Resident Mission, Phnom Penh',
    source: 'https://southeastasiainfra.com/adb-cambodia-support-electric-tuk-tuk-transition/',
  },
  {
    id: 'cma',
    types: ['tuktuk'],
    badge: ['CMA', '#6D28D9'],
    name: 'Cambodia Microfinance Association',
    kind: 'Industry group',
    offer: 'Recommends EV three-wheeler loans to its member lenders.',
    contact: 'cma-network.org',
    website: 'https://www.cma-network.org',
    benefits: ['Asks its member lenders to offer EV three-wheeler loans', 'Can point you to a lender near you'],
    map: 'Cambodia Microfinance Association, Phnom Penh',
    source: 'https://www.cma-network.org/publication-downloadFile/359',
  },
]

/** Makers and dealers: where to buy the EV once the loan is approved. */
export const SELLERS: Partner[] = [
  {
    id: 'onion-buy',
    types: ['moto', 'tuktuk'],
    badge: ['ON', '#0E7C66'],
    name: 'ONiON Mobility',
    kind: 'EV moto and tuk-tuk maker, Phnom Penh',
    offer: 'Assembles electric motorcycles and electric three-wheelers in Cambodia.',
    contact: '18th floor, No. 176, Street 63, BKK1, Phnom Penh',
    benefits: ['Made in Cambodia', 'Electric motos and tuk-tuks from the same maker'],
    map: 'ONiON Mobility, Street 63, BKK1, Phnom Penh',
    source: 'https://asianews.network/south-koreans-considering-joining-cambodias-burgeoning-e-bike-assembly-sector/',
  },
  {
    id: 'verywords',
    types: ['moto'],
    badge: ['VW', '#0F766E'],
    name: 'Verywords',
    kind: 'EV moto maker (South Korea), plant in Cambodia',
    offer: 'Assembles e-motorbikes in Cambodia. Gave 8,000 e-motorbikes to the government in 2025 and plans charging stations.',
    contact: 'Contact details not found yet',
    benefits: ['E-motorbikes assembled in Cambodia', 'Plans more than 200 charging stations'],
    map: 'Verywords electric motorbike, Cambodia',
    source: 'https://www.phnompenhpost.com/national/korean-company-donates-8-000-ebikes-to-kingdom',
  },
  {
    id: 'thada',
    types: ['moto'],
    badge: ['TH', '#9A3412'],
    name: 'Thada',
    kind: 'E-motorcycle brand, in Cambodia since 2018',
    offer: 'Sells electric motorcycles in Cambodia (MCLS Synergy, Malaysia).',
    contact: 'Contact details not found yet',
    benefits: ['Sold in Cambodia since 2018'],
    map: 'Thada electric motorcycle, Phnom Penh',
    source: 'https://www.bernama.com/lite/news.php?id=2346125',
  },
  {
    id: 'byd',
    types: ['car'],
    badge: ['BYD', '#374151'],
    name: 'BYD Cambodia',
    kind: 'EV car maker, showrooms in Phnom Penh',
    offer: 'Sells electric cars like the Atto 3 and Dolphin. Has several showrooms and a service centre in Phnom Penh.',
    contact: 'Showrooms in Phnom Penh (see the BYD store list)',
    website: 'https://www.byd.com/en-kh/find-store',
    benefits: ['Several showrooms in Phnom Penh', 'Has an after-sales service centre', 'In Cambodia since 2020'],
    map: 'BYD showroom, Phnom Penh',
    source: 'https://autonews.gasgoo.com/articles/ev/70033977',
  },
]

export const ALL_PARTNERS = [...PARTNERS.rent, ...PARTNERS.loan, ...SELLERS, ...SUPPORTERS]
export const partnerById = (id?: string) => ALL_PARTNERS.find((p) => p.id === id)

/** Questions to ask before signing, for each way to get an EV. */
export const ASK: Record<Kind, string[]> = {
  rent: ['How much a day, and what does it include (charging, repairs)?', 'Is there a deposit?', 'What happens if the battery or the EV breaks?', 'Can I stop renting any time?'],
  loan: ['What is the interest rate a year?', 'How much do I pay first (down payment)?', 'How many years, and how much a day or a month?', 'What happens if I pay late?'],
  buy: ['What is the full price, and what is included?', 'How long is the warranty, and for the battery?', 'How much is a new battery?', 'Where do I get it repaired?'],
  support: ['Is there a programme I can join now?', 'Which lender or company do you work with?'],
}

/** What to bring when you meet them. */
export const BRING: Record<Kind, string[]> = {
  rent: ['National ID card', 'Driving licence', 'Your Grab income report'],
  loan: ['National ID card', 'Driving licence', 'Family book or proof of address', 'Your Grab income report'],
  buy: ['National ID card', 'Driving licence', 'Your loan approval from the bank'],
  support: ['Your questions', 'Your Grab income report, if they ask'],
}

/** Which list a partner is on. */
export const wayOf = (p: Partner): Kind =>
  PARTNERS.rent.includes(p) ? 'rent' : PARTNERS.loan.includes(p) ? 'loan' : SELLERS.includes(p) ? 'buy' : 'support'

/**
 * Sample energy cost for 100 km, in riel. Fuel about ៛4,500 a litre, charging ៛750 a kWh (Grab price).
 * Moto: 2.5 L or 3 kWh. Tuk-tuk: LPG about ៛160/km or 6 kWh. Car: 7 L or 15 kWh.
 */
export const ENERGY_100KM: Record<EvType, { fuel: number; ev: number; fuelName: string }> = {
  moto: { fuel: 11250, ev: 2250, fuelName: 'Petrol' },
  tuktuk: { fuel: 16000, ev: 4500, fuelName: 'LPG' },
  car: { fuel: 31500, ev: 11250, fuelName: 'Petrol' },
}

/** Sample: the trip history Grab can give the driver to show a lender. */
export const INCOME_REPORT: [name: string, value: string][] = [
  ['Driving with Grab since', 'March 2023'],
  ['Trips, last 6 months', '1,240'],
  ['Average earnings a day', '៛96,000'],
  ['Rating', '5.0'],
  ['Trips completed', '100%'],
]

/** What Grab sets for the driver app on the Grab website (Driver app settings). Same fields as the website. */
export type AppSettings = {
  off: string[]
  serves: Record<string, EvType[]>
  discount: number
  dailyGoal: number
  dailyReward: number
  minMonths: number
  minTrips: number
  minRating: number
}
export const DEFAULT_SETTINGS: AppSettings = { off: [], serves: {}, discount: 15, dailyGoal: 7, dailyReward: 10000, minMonths: 6, minTrips: 300, minRating: 4.5 }

/** Partners Grab shows in the app, with the EV types Grab set for them */
export const livePartners = (list: Partner[], s: AppSettings) =>
  list.filter((p) => !s.off.includes(p.id)).map((p) => (s.serves[p.id] ? { ...p, types: s.serves[p.id] } : p))

/** This driver's Grab record (the same numbers as the income report) */
export const MY_RECORD = { months: 45, trips6m: 1240, rating: 5.0 }

/** What the driver still needs before Grab can make an income report. Empty when they qualify. */
export function reportGaps(s: AppSettings, r = MY_RECORD) {
  const gaps: [string, Record<string, string | number>][] = []
  if (r.months < s.minMonths) gaps.push(['Drive with Grab for {n} months', { n: s.minMonths }])
  if (r.trips6m < s.minTrips) gaps.push(['Finish {n} trips in 6 months (you have {have})', { n: s.minTrips.toLocaleString('en-US'), have: r.trips6m.toLocaleString('en-US') }])
  if (r.rating < s.minRating) gaps.push(['Keep a rating of {n} or more', { n: s.minRating.toFixed(1) }])
  return gaps
}
