// Vehicle loans of ten well-known banks in Cambodia, from what they publish. Collected on 29 December 2026; sources and
// details are in research/cambodia-ev-loans.md. Nobody has agreed these with the banks yet: confirm them before real
// drivers see them.
//
// Almost all of it is written for cars. Only Sathapana names the tuk-tuk (`publishedFor`), so for the others the app
// tells the driver to ask first. No bank publishes a minimum Grab rating, months with Grab, or days until the answer.
// Interest nobody publishes carries `rateEstimate`, and "from x%" carries `rateFrom`: neither is ever called the cheapest.
import type { Kind, Product, TenorRule } from './loans'

/**
 * The most of their earnings a driver may pay back. Chief Bank asks for an income of twice the payment, which is 50%, and
 * an economist quoted by Wing Bank says loans rarely go over 50 to 60% of income.
 */
const MAX_SHARE = 0.5

/**
 * How long a driver may borrow for a tuk-tuk or moto, by their average monthly earnings with Grab (US dollars). Only the
 * short loans ask for higher earnings, because they cost more a day. 36 months and longer is open to everyone. Which
 * years go with which earnings is our own rule. The amounts are
 * from the ILO survey of app drivers in Phnom Penh: tuk-tuk drivers earn $477 a month on average, taxi drivers, who earn
 * most, $581. Every length a loan has must be in one of the lists, or nobody can choose it.
 */
export const TENORS: TenorRule[] = [
  { from: 580, months: [12, 24, 36, 48, 60] },
  { from: 480, months: [24, 36, 48, 60] },
  { from: 0, months: [36, 48, 60] },
]
/** The longest loan for a tuk-tuk or moto. Banks go up to 96 months, but for cars. */
const LONGEST_LIGHT = 60

/** What the app sends for every loan. The bank's own papers come after these. */
const FROM_US = ['earnings', 'quote']
/** For banks that do not publish a list of papers. */
const USUAL = [...FROM_US, 'id', 'family', 'licence', 'selfie']
const LENGTHS = [12, 24, 36, 48, 60, 72, 84, 96]

type Info = NonNullable<Product['info']>
type Bank = Pick<Product, 'bank' | 'rateMin' | 'rateMax' | 'rateEstimate' | 'rateFrom' | 'amountMax' | 'amountMin' | 'downPct' | 'fee' | 'docs' | 'office'> & {
  id: string
  /** The longest loan in months. `light`: for a tuk-tuk or moto, when the bank says so */
  longest: number
  longestLight?: number
  minEarnings?: number
  publishedFor?: Kind[]
  info: Omit<Info, 'publishedFor'>
}

const BANKS: Bank[] = [
  {
    id: 'aba',
    bank: 'ABA Bank',
    // ABA says "negotiable". 8.99% is what a BYD dealer shows for ABA: bydglobalcambodia.com/en/finance
    rateMin: 8.99,
    rateMax: 8.99,
    rateEstimate: true,
    amountMax: 150000,
    downPct: 0, // "up to the purchase price of the car"
    longest: 96,
    fee: { pct: 1, min: 0 },
    docs: [...USUAL, 'collateral'],
    office: { address: '141 and 148 Preah Sihanouk Blvd, Phnom Penh', phone: '1800 204 204' },
    info: { confirmed: false, notes: [['You need land or a house with a strong title as security'], ['Fee: {n}% of the loan', { n: 1 }], ['No penalty if you pay it back early']] },
  },
  {
    id: 'acleda',
    bank: 'ACLEDA Bank',
    rateMin: 11,
    rateMax: 18,
    amountMax: 250000,
    downPct: 15, // a new electric car, with the car itself as security
    longest: 60,
    docs: [...FROM_US, 'id', 'family', 'income'],
    office: { address: '61 Preah Monivong Blvd, Phnom Penh', phone: '023 994 444' },
    info: { confirmed: true, notes: [['For people with a regular income'], ['The loan must end before you are {n}', { n: 60 }], ['Your address must be certified by the local authority']], source: 'https://www.acledabank.com.kh/kh/eng/ps_crcarloan' },
  },
  {
    id: 'canadia',
    bank: 'Canadia Bank',
    rateMin: 7.75, // its rate for electric vehicles
    rateMax: 8.25,
    amountMax: 100000, // no limit found
    downPct: 20,
    longest: 72,
    fee: { pct: 1, min: 250 },
    docs: [...FROM_US, 'id', 'family', 'licence', 'income'],
    office: { address: '315 Ang Doung St, corner of Monivong Blvd, Phnom Penh', phone: '023 868 222' },
    info: {
      confirmed: true,
      notes: [
        ['Special interest for electric vehicles'],
        ['Fee: {n}% of the loan, at least {amt}', { n: 1, amt: '$250' }],
        ['You must buy vehicle insurance'],
        ['If you pay it all back in the first 24 months: {n}% penalty', { n: 3 }],
        ['It asks for a copy of a land title to show where you live'],
        ['If you have an employer: 3 months or more in that job'],
      ],
      source: 'https://www.canadiabank.com.kh/personal/car-loan',
    },
  },
  {
    id: 'kbprasac',
    bank: 'KB PRASAC Bank',
    rateMin: 11.52, // published as 0.96% to 1.50% a month
    rateMax: 18,
    amountMax: 50000,
    downPct: 20,
    longest: 84,
    docs: [...FROM_US, 'id', 'family', 'income'],
    info: { confirmed: true, notes: [['Borrow up to {amt}', { amt: '$50,000' }], ['Age {a} to {b}', { a: 20, b: 65 }], ['You need a legal business and a regular income']], source: 'https://www.kbprasacbank.com.kh/en/personal/loans/dream-car-loan/' },
  },
  {
    id: 'wing',
    bank: 'Wing Bank',
    rateMin: 12,
    rateMax: 12,
    rateFrom: true,
    amountMin: 5000,
    amountMax: 100000,
    downPct: 10,
    longest: 96,
    docs: USUAL,
    office: { address: '721 Preah Monivong Blvd, Phnom Penh', phone: '023 999 989' },
    info: { confirmed: true, notes: [['Borrow {a} to {b}', { a: '$5,000', b: '$100,000' }], ['Age {a} to {b}', { a: 18, b: 65 }], ['There is a fee, and you must buy vehicle insurance']], source: 'https://www.wingbank.com.kh/en/car-loan' },
  },
  {
    id: 'sathapana',
    bank: 'Sathapana Bank',
    rateMin: 18,
    rateMax: 18,
    amountMax: 50000, // no limit found
    downPct: 30,
    longest: 60,
    longestLight: 48, // "motor rickshaw/tuktuk"
    publishedFor: ['tuk-tuk', 'car'],
    fee: { pct: 1, min: 100 },
    docs: USUAL,
    info: { confirmed: false, notes: [['Fee: {n}% of the loan, at least {amt}', { n: 1, amt: '$100' }], ['Age {a} to {b}', { a: 18, b: 55 }], ['Cambodian citizens with a steady income or business']], source: 'https://www.sathapana.com.kh/en/personal-banking/loans/auto-loan' },
  },
  {
    id: 'hattha',
    bank: 'Hattha Bank',
    rateMin: 15.6, // published as "as low as 1.30%" a month
    rateMax: 15.6,
    rateFrom: true,
    amountMax: 50000,
    downPct: 20, // not found: what most of the other banks ask
    longest: 60,
    docs: USUAL,
    info: { confirmed: false, notes: [['Borrow up to {amt}', { amt: '$50,000' }], ['We did not find how much you pay first. We used {n}%.', { n: 20 }]], source: 'https://www.hatthabank.com/page/consumption-loan' },
  },
  {
    id: 'maybank',
    bank: 'Maybank',
    rateMin: 8.5,
    rateMax: 8.5,
    rateFrom: true,
    amountMax: 100000, // no limit found
    downPct: 20,
    longest: 84,
    docs: USUAL,
    info: { confirmed: false, notes: [['From an offer for BYD electric cars that has ended. Ask for the terms now.']], source: 'https://bydglobalcambodia.com/en/finance' },
  },
  {
    id: 'cimb',
    bank: 'CIMB Bank',
    rateMin: 9, // its own pages say "from 9%" and "12% to 15%"
    rateMax: 15,
    amountMax: 100000, // no limit found
    downPct: 20,
    longest: 84,
    fee: { pct: 1, min: 350 },
    docs: [...FROM_US, 'id', 'licence', 'income'],
    info: {
      confirmed: false,
      notes: [['Fee: {n}% of the loan, at least {amt}', { n: 1, amt: '$350' }], ['Age {a} to {b}', { a: 18, b: 65 }], ['You must buy vehicle insurance']],
      source: 'https://www.cimbbank.com.kh/en/personal/day-to-day-banking/financing/auto-loan/auto-loan-for-ev.html',
    },
  },
  {
    id: 'jtrust',
    bank: 'J Trust Royal Bank',
    rateMin: 8,
    rateMax: 8,
    rateFrom: true,
    amountMax: 100000, // no limit found
    downPct: 20,
    longest: 84,
    fee: { pct: 1, min: 150 },
    minEarnings: 1000,
    docs: [...FROM_US, 'id', 'income'],
    info: {
      confirmed: false,
      notes: [['You must earn {amt} or more a month', { amt: '$1,000' }], ['Fee: {n}% of the loan, at least {amt}', { n: 1, amt: '$150' }], ['Age {a} to {b}', { a: 21, b: 65 }], ['You must buy vehicle insurance']],
      source: 'https://jtrustroyal.com/personal-banking/loan/car-loan',
    },
  },
]

/** Each bank gives two: one for a tuk-tuk or moto, where the length depends on earnings, and one for a car. */
export const BANK_LOANS: Product[] = BANKS.flatMap(({ id, longest, longestLight, minEarnings = 0, publishedFor = ['car'], info, ...bank }) => {
  const base = { ...bank, bankId: `p-${id}`, approvalDays: null, info: { ...info, publishedFor } }
  const rules = { grabMonths: 0, minRating: 0, maxShare: MAX_SHARE, minEarnings }
  const upTo = (max: number) => LENGTHS.filter((m) => m <= max)
  return [
    // Not for cars: over 1 to 3 years a car costs more a day than most drivers could pay
    { ...base, id: `loan-${id}`, name: 'Vehicle loan', kinds: ['tuk-tuk', 'moto'], months: upTo(Math.min(longestLight ?? longest, LONGEST_LIGHT)), rules: { ...rules, tenors: TENORS } },
    { ...base, id: `loan-${id}-car`, name: 'Car loan', kinds: ['car'], months: upTo(longest), rules },
  ]
})
