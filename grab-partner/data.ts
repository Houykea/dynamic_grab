/**
 * SAMPLE data for the Grab EV partner portal prototype.
 * Partner names follow the partnership plan (ABA, BYD, ONiON, Charge+, UnifyCharge); drivers,
 * vehicles, prices and figures are made up. Charging prices follow the driver app
 * (Charge+ ៛750/kWh public, 15% Grab discount), loans 5–10% a year.
 */
import { STATIONS } from './stations'
import type { ApiKey, PartnerStatus } from './onboard'

export type PartnerType = 'bank' | 'oem' | 'charging' | 'admin'

export type Partner = {
  id: string
  name: string
  type: PartnerType
  initials: string
  since: string
  contact: string
  email: string
  contract?: Contract // set when the partner joined through the portal
  /* API onboarding: Grab registers the partner, the partner connects through the API. */
  status?: PartnerStatus // none = live (joined before API onboarding)
  phone?: string
  tin?: string
  docs?: string[] // documents Grab received
  invite?: { token: string; sentAt: string; expires: string; acceptedAt?: string }
  keys?: ApiKey[]
  webhookUrl?: string
  checks?: Record<string, string> // go-live check id -> when it passed in sandbox
  goLive?: { requestedAt?: string; decidedAt?: string; note?: string }
  log?: Note[] // event log: who did what, when
}

export type Contract = { name: string; size: number; uploadedAt: string; by: string }

export const PARTNERS: Partner[] = [
  { id: 'p-aba', name: 'ABA Bank', type: 'bank', initials: 'ABA', since: '2026-03-01', contact: 'EV loans desk', email: 'ev-loans@aba.example' },
  { id: 'p-byd', name: 'BYD', type: 'oem', initials: 'BYD', since: '2026-02-10', contact: 'Fleet sales', email: 'fleet@byd.example' },
  { id: 'p-oinion', name: 'ONiON', type: 'oem', initials: 'ON', since: '2026-05-05', contact: 'Partner team', email: 'partners@oinion.example' },
  { id: 'p-uc', name: 'Charge+', type: 'charging', initials: 'C+', since: '2026-04-20', contact: 'Grab account team', email: 'grab@chargeplus.example' },
  { id: 'p-unify', name: 'UnifyCharge', type: 'charging', initials: 'UC', since: '2026-06-15', contact: 'Partnerships', email: 'partners@unifycharge.example' },
  { id: 'p-grab', name: 'Grab EV Partnerships', type: 'admin', initials: 'G', since: '2026-01-01', contact: 'Partnership team', email: 'ev-partners@grab.example' },
]

export const TYPE_LABEL: Record<PartnerType, string> = {
  bank: 'Bank',
  oem: 'Manufacturer',
  charging: 'Charging station',
  admin: 'Grab',
}

export const partnerName = (db: Pick<DB, 'partners'>, id?: string) => db.partners.find((p) => p.id === id)?.name ?? '–'

/* ---------------- Contract terms ---------------- */
export const CHARGE = { publicPrice: 750, discount: 0.15, grabFunds: 0.5 } // KHR/kWh; Grab pays half the discount back
export const grabPrice = CHARGE.publicPrice * (1 - CHARGE.discount)
export const LOAN_RATES = { min: 5, max: 10 }
export const AFFORD_LIMIT = 0.35 // daily repayment must stay under 35% of average daily earnings

/* ---------------- Drivers moving through the relay ---------------- */
export type Plan = 'loan' | 'own' | 'rent'
export const PLAN_LABEL: Record<Plan, string> = { loan: 'EV Smart Loan', own: 'Own as you drive', rent: 'Rent, pay as you go' }

export type Stage = 'lead' | 'bank_review' | 'declined' | 'ordered' | 'prep' | 'ready' | 'active' | 'linked'

/** The four legs of the relay and who carries each. */
export const LEGS = [
  { id: 'grab', label: 'Grab', owner: 'admin', stages: ['lead'] as Stage[], verb: 'Pre-qualifies the driver' },
  { id: 'bank', label: 'Bank', owner: 'bank', stages: ['bank_review'] as Stage[], verb: 'Approves the financing' },
  { id: 'maker', label: 'Manufacturer', owner: 'oem', stages: ['ordered', 'prep', 'ready'] as Stage[], verb: 'Prepares and hands over the EV' },
  { id: 'charge', label: 'Charging', owner: 'charging', stages: ['active', 'linked'] as Stage[], verb: 'Links the account, Grab price at the charger' },
] as const

export const STAGE_LABEL: Record<Stage, string> = {
  lead: 'New lead',
  bank_review: 'Bank review',
  declined: 'Declined',
  ordered: 'Vehicle ordered',
  prep: 'In preparation',
  ready: 'Ready for pickup',
  active: 'EV on the road',
  linked: 'Charging linked',
}

export type Ev = { at: string; by: string; text: string }

export type Loan = { amount: number; term: number; rate?: number; decidedAt?: string; reason?: string; docsRequested?: boolean }

export type Driver = {
  id: string
  name: string
  phone: string
  area: string
  tenure: number // years driving with Grab
  rating: number
  trips30: number
  avgDaily: number // USD a day, from Grab earnings
  plan: Plan
  stage: Stage
  bankId?: string
  loan?: Loan
  modelId: string
  ucAccount?: string
  /** The charging partner the driver linked (Charge+ when missing) */
  chargeId?: string
  updatedAt: string
  events: Ev[]
}

export type EVModel = { id: string; maker: string; kind: 'car' | 'tuk-tuk' | 'moto'; name: string; battery: number; range: number; price: number; stock: number }
export const MODELS: EVModel[] = [
  { id: 'm-dolphin', maker: 'p-byd', kind: 'car', name: 'BYD Dolphin', battery: 44.9, range: 340, price: 24900, stock: 5 },
  { id: 'm-atto3', maker: 'p-byd', kind: 'car', name: 'BYD Atto 3', battery: 60.5, range: 410, price: 32900, stock: 3 },
  { id: 'm-tuk', maker: 'p-oinion', kind: 'tuk-tuk', name: 'ONiON EV tuk-tuk', battery: 7.2, range: 120, price: 4800, stock: 14 },
  { id: 'm-moto', maker: 'p-oinion', kind: 'moto', name: 'ONiON EV moto', battery: 3.6, range: 90, price: 2100, stock: 22 },
]
export const modelOf = (id: string) => MODELS.find((m) => m.id === id) ?? MODELS[2]
export const makerOf = (db: Pick<DB, 'partners'>, modelId: string) => partnerName(db, modelOf(modelId).maker)
export const TERMS = (modelId: string) => (modelOf(modelId).kind === 'car' ? [36, 48, 60] : [24, 36, 48])

export type Session = { id: string; driverId: string; station: string; at: string; kwh: number }
export type Claim = { id: string; driverId: string; issue: string; centre: string; status: 'open' | 'approved' | 'rejected' | 'done'; at: string; cost: number }

export type Settlement = {
  id: string
  partnerId: string
  period: string
  currency: 'USD' | 'KHR'
  direction: 'to_partner' | 'to_grab'
  lines: { label: string; amount: number }[]
  status: 'draft' | 'confirmed' | 'paid'
}

/* ---------------- Promotions: partner submits, Grab reviews and rolls out ---------------- */
export type Promotion = {
  id: string
  partnerId: string
  title: string
  details: string[] // what the driver gets, up to 3 short lines
  img: string // banner: a /banners path or an uploaded image (data URL)
  status: 'review' | 'live' | 'sent_back' | 'ended'
  start: string
  end: string
  submittedAt: string
  reviewNote?: string // why Grab sent it back
  rolledOutAt?: string
  shown: number
  taps: number
  leads: number
}

export const PROMO_STATUS: Record<Promotion['status'], string> = {
  review: 'Waiting for Grab review',
  live: 'Live in driver app',
  sent_back: 'Sent back',
  ended: 'Ended',
}

/* ---------------- New partners: submit → Grab review → Grab uploads contract ---------------- */
export const ONBOARD_STEPS = [
  { id: 'submitted', label: 'Application submitted', who: 'You', text: 'Tell us what you offer Grab drivers.' },
  { id: 'review', label: 'Grab review', who: 'Grab', text: 'We check if you qualify and talk with you directly.' },
  { id: 'contract', label: 'Contract uploaded', who: 'Grab', text: 'Grab uploads the signed partnership contract.' },
  { id: 'active', label: 'Active partner', who: 'Grab', text: 'You sign in to the portal and send promotions.' },
] as const

export type AppStatus = 'pending' | 'qualified' | 'not_qualified' | 'active'
export const APP_STATUS: Record<AppStatus, string> = {
  pending: 'Pending review',
  qualified: 'Qualified, contract next',
  not_qualified: 'Not qualified',
  active: 'Active partner',
}
/** Which ONBOARD_STEPS index the application is on. */
export const stepOf = (s: AppStatus) => ({ pending: 1, not_qualified: 1, qualified: 2, active: 4 })[s]

export type Note = { at: string; by: string; text: string }

export type Application = {
  ref: string
  company: string
  type: Exclude<PartnerType, 'admin'>
  contact: string
  email: string
  phone: string
  offer: string
  volume: string
  submittedAt: string
  status: AppStatus
  notes: Note[] // Grab's notes from direct discussions, internal
  contract?: Contract
  partnerId?: string // set when the contract is uploaded
}

export type Member = { id: string; partnerId: string; name: string; email: string; role: 'Admin' | 'Operator' | 'Viewer'; last: string }

/* ---------------- helpers ---------------- */
export const usd = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
export const usd2 = (n: number) => '$' + n.toFixed(2)
export const khr = (n: number) => '៛' + Math.round(n).toLocaleString('en-US')
export const money = (n: number, c: 'USD' | 'KHR') => (c === 'USD' ? usd(n) : khr(n))
export const fileSize = (b: number) => (b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB')

/** Monthly payment for an amortised loan. */
export function monthly(amount: number, ratePct: number, term: number) {
  const r = ratePct / 100 / 12
  return r === 0 ? amount / term : (amount * r) / (1 - (1 + r) ** -term)
}
export const daily = (amount: number, ratePct: number, term: number) => monthly(amount, ratePct, term) / 30

/** Suggested rate from the driver's Grab record: longer tenure and better rating, lower rate. */
export function suggestRate(d: Pick<Driver, 'tenure' | 'rating' | 'trips30'>) {
  let r = 10
  r -= Math.min(d.tenure, 5) * 0.6
  r -= (d.rating - 4.5) * 4
  r -= d.trips30 > 250 ? 0.8 : 0
  return Math.max(LOAN_RATES.min, Math.min(LOAN_RATES.max, Math.round(r * 2) / 2))
}

export const ago = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return Math.floor(s / 60) + ' min ago'
  if (s < 86400) return Math.floor(s / 3600) + ' h ago'
  const d = Math.floor(s / 86400)
  return d === 1 ? 'yesterday' : d + ' days ago'
}
export const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
export const dayTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')

/* ---------------- seed ---------------- */
function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const NAMES = [
  'Sokha Chan', 'Dara Kim', 'Sreymom Heng', 'Vibol Touch', 'Piseth Long', 'Chanthy Meas', 'Rithy Sok', 'Bopha Nhem',
  'Sophal Ouk', 'Kosal Prum', 'Nary Yim', 'Vanna Seng', 'Makara Chea', 'Sothea Keo', 'Ratha Lim', 'Kunthea Phan',
  'Visal Hor', 'Leakhena Mao', 'Samnang Pich', 'Channary Ros', 'Bunthoeun Ly', 'Sreyneang Tep', 'Phearum Im', 'Dyna Chhay',
  'Sambath Nov', 'Rachana Sim',
]
const AREAS = ['Toul Kork', 'Sen Sok', 'Chamkar Mon', 'Daun Penh', 'Chroy Changvar', 'Mean Chey', '7 Makara', 'Russey Keo']
const STAGE_PLAN: Stage[] = [
  'lead', 'lead', 'lead', 'lead',
  'bank_review', 'bank_review', 'bank_review', 'bank_review', 'bank_review',
  'declined', 'declined',
  'ordered', 'ordered', 'ordered',
  'prep', 'prep',
  'ready', 'ready',
  'active', 'active', 'active',
  'linked', 'linked', 'linked', 'linked', 'linked',
]

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString()

/** EV types the driver app offers */
export type EvType = 'moto' | 'tuktuk' | 'car'
export const EV_TYPE_LABEL: Record<EvType, string> = { moto: 'Moto', tuktuk: 'Tuk-tuk', car: 'Car' }
export const kindOf = (modelId: string): EvType => ({ moto: 'moto', 'tuk-tuk': 'tuktuk', car: 'car' } as const)[modelOf(modelId).kind]

/** The partners drivers see in the driver app, by what they do there (same ids as the app). */
export const APP_DIRECTORY: { id: string; name: string; role: string; types: EvType[] }[] = [
  { id: 'onion', name: 'ONiON Mobility', role: 'Rental', types: ['tuktuk'] },
  { id: 'ezgo', name: 'EZ Go', role: 'Rental', types: ['tuktuk'] },
  { id: 'amk', name: 'AMK Microfinance', role: 'Loan', types: ['moto', 'tuktuk'] },
  { id: 'cimb', name: 'CIMB Bank Cambodia', role: 'Loan', types: ['car'] },
  { id: 'acleda', name: 'ACLEDA Bank', role: 'Loan', types: ['moto'] },
  { id: 'onion-buy', name: 'ONiON Mobility', role: 'Seller', types: ['moto', 'tuktuk'] },
  { id: 'verywords', name: 'Verywords', role: 'Seller', types: ['moto'] },
  { id: 'thada', name: 'Thada', role: 'Seller', types: ['moto'] },
  { id: 'byd', name: 'BYD Cambodia', role: 'Seller', types: ['car'] },
  { id: 'p-uc', name: 'Charge+', role: 'Charging', types: ['moto', 'tuktuk', 'car'] },
  { id: 'p-unify', name: 'UnifyCharge', role: 'Charging', types: ['moto', 'tuktuk', 'car'] },
]

/** What Grab controls in the driver app. Changes reach every driver's app within seconds. */
export type Settings = {
  /** partner ids hidden from drivers */
  off: string[]
  /** EV types a partner serves, when Grab changed them */
  serves: Record<string, EvType[]>
  /** charging discount, percent */
  discount: number
  /** EV trips a day for the daily reward, and the reward in riel */
  dailyGoal: number
  dailyReward: number
  /** who can make a Grab income report */
  minMonths: number
  minTrips: number
  minRating: number
}
export const DEFAULT_SETTINGS: Settings = { off: [], serves: {}, discount: 15, dailyGoal: 7, dailyReward: 10000, minMonths: 6, minTrips: 300, minRating: 4.5 }

export type DB = {
  settings: Settings
  partners: Partner[]
  drivers: Driver[]
  sessions: Session[]
  claims: Claim[]
  settlements: Settlement[]
  promotions: Promotion[]
  applications: Application[]
  members: Member[]
  stations: Record<string, boolean> // station id -> online
  models: EVModel[]
  version: number
}

export const DB_VERSION = 5
/** localStorage key for the portal data. The driver app reads live promotions from it (src/promoFeed.ts). */
export const DB_KEY = 'gp-db'

/** Partners Grab registered for the API, at different onboarding steps (sample data). */
function onboardingPartners(): Partner[] {
  const g = 'Partnership team'
  const all = (ids: string[], h: number) => Object.fromEntries(ids.map((id, i) => [id, hoursAgo(h - i * 3)]))
  return [
    {
      id: 'p-hattha', name: 'Hattha Bank', type: 'bank', initials: 'HB', since: hoursAgo(260).slice(0, 10), contact: 'Sokha Chan', email: 'sokha@hattha.example', phone: '+855 23 999 101', tin: 'K001-100200300',
      docs: ['Business registration', 'Patent tax certificate', 'Director ID or passport', 'NBC licence', 'Signed contract'],
      status: 'golive_requested',
      invite: { token: 'demo-hattha', sentAt: hoursAgo(250), expires: hoursAgo(82), acceptedAt: hoursAgo(240) },
      keys: [{ env: 'sandbox', key: 'gk_test_4a91c2e07b3d55f1a8e2', createdAt: hoursAgo(240) }],
      webhookUrl: 'https://api.hattha.example/grab/webhooks',
      checks: all(['me', 'offer', 'webhook', 'approve', 'decline', 'disburse'], 200),
      goLive: { requestedAt: hoursAgo(5) },
      log: [
        { at: hoursAgo(260), by: g, text: 'Registered Hattha Bank.' },
        { at: hoursAgo(250), by: g, text: 'Sent the invite to sokha@hattha.example.' },
        { at: hoursAgo(240), by: 'Sokha Chan', text: 'Signed in and got a sandbox key.' },
        { at: hoursAgo(5), by: 'Sokha Chan', text: 'Asked for go-live. All 6 checks passed.' },
      ],
    },
    {
      id: 'p-wbf', name: 'WB Finance', type: 'bank', initials: 'WB', since: hoursAgo(80).slice(0, 10), contact: 'Dara Mey', email: 'dara@wbfinance.example', phone: '+855 23 888 202',
      docs: ['Business registration', 'Patent tax certificate', 'NBC licence', 'Signed contract'],
      status: 'sandbox',
      invite: { token: 'demo-wbf', sentAt: hoursAgo(78), expires: hoursAgo(-90), acceptedAt: hoursAgo(60) },
      keys: [{ env: 'sandbox', key: 'gk_test_77b0e4d1c9a2f63e58d0', createdAt: hoursAgo(60) }],
      webhookUrl: 'https://wbfinance.example/hooks/grab',
      checks: all(['me', 'offer', 'webhook'], 50),
      log: [
        { at: hoursAgo(80), by: g, text: 'Registered WB Finance.' },
        { at: hoursAgo(78), by: g, text: 'Sent the invite to dara@wbfinance.example.' },
        { at: hoursAgo(60), by: 'Dara Mey', text: 'Signed in and got a sandbox key.' },
      ],
    },
    {
      id: 'p-thada', name: 'Thada', type: 'oem', initials: 'TH', since: hoursAgo(6).slice(0, 10), contact: 'Vanna Thach', email: 'vanna@thada.example', phone: '+855 12 777 303',
      docs: ['Business registration', 'Patent tax certificate', 'Signed contract'],
      status: 'invited',
      invite: { token: 'demo-thada', sentAt: hoursAgo(5), expires: hoursAgo(-163) },
      log: [
        { at: hoursAgo(6), by: g, text: 'Registered Thada.' },
        { at: hoursAgo(5), by: g, text: 'Sent the invite to vanna@thada.example.' },
      ],
    },
  ]
}

export function seed(): DB {
  const r = rng(1042)
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const name = (id: string) => PARTNERS.find((p) => p.id === id)!.name
  const drivers: Driver[] = NAMES.map((driverName, i) => {
    const stage = STAGE_PLAN[i]
    // about a third drive cars (BYD), the rest tuk-tuks and motos (ONiON)
    const modelId = i % 3 === 0 ? (i % 2 ? 'm-atto3' : 'm-dolphin') : i % 7 === 0 ? 'm-moto' : 'm-tuk'
    const m = modelOf(modelId)
    const tenure = 1 + Math.floor(r() * 6)
    const rating = Math.round((4.5 + r() * 0.5) * 100) / 100
    const trips30 = 140 + Math.floor(r() * 180)
    const avgDaily = m.kind === 'car' ? Math.round(42 + r() * 30) : Math.round(14 + r() * 14)
    const plan: Plan = stage === 'lead' ? pick(['loan', 'own', 'rent']) : i % 5 === 0 ? 'rent' : i % 4 === 0 ? 'own' : 'loan'
    const bankId = plan === 'rent' ? undefined : 'p-aba'
    const start = 24 * (2 + (STAGE_PLAN.length - i) * 1.4)
    const d: Driver = {
      id: 'D-' + (1100 + i * 7),
      name: driverName,
      phone: '+855 1' + Math.floor(r() * 9) + ' ' + String(100 + Math.floor(r() * 899)) + ' ' + String(100 + Math.floor(r() * 899)),
      area: pick(AREAS),
      tenure,
      rating,
      trips30,
      avgDaily,
      plan,
      stage,
      modelId,
      updatedAt: hoursAgo(2 + i * 3),
      events: [{ at: hoursAgo(start), by: 'Driver app', text: `Asked for ${PLAN_LABEL[plan]}, ${m.name}` }],
    }
    const after = (s: Stage[]) => s.includes(stage)
    if (bankId && after(['bank_review', 'declined', 'ordered', 'prep', 'ready', 'active', 'linked'])) {
      d.bankId = bankId
      d.loan = { amount: m.price, term: plan === 'own' ? 48 : pick(TERMS(modelId)) }
      d.events.push({ at: hoursAgo(start - 20), by: 'Grab', text: `Pre-qualified, sent to ${name(bankId)}` })
      if (stage === 'declined') {
        d.loan.decidedAt = hoursAgo(start - 40)
        d.loan.reason = 'Repayment above 35% of daily earnings'
        d.events.push({ at: d.loan.decidedAt, by: name(bankId), text: 'Declined: ' + d.loan.reason })
      } else if (stage !== 'bank_review') {
        d.loan.rate = suggestRate(d)
        d.loan.decidedAt = hoursAgo(start - 44)
        d.events.push({ at: d.loan.decidedAt, by: name(bankId), text: `Approved at ${d.loan.rate}% a year` })
      }
    }
    const maker = name(m.maker)
    if (plan === 'rent' && stage !== 'lead') d.events.push({ at: hoursAgo(start - 20), by: 'Grab', text: 'Pre-qualified for the rental fleet' })
    if (after(['ordered', 'prep', 'ready', 'active', 'linked'])) d.events.push({ at: hoursAgo(start - 50), by: 'Grab', text: `Ordered ${m.name} from ${maker}` })
    if (after(['prep', 'ready', 'active', 'linked'])) d.events.push({ at: hoursAgo(start - 70), by: maker, text: 'Vehicle in preparation' })
    if (after(['ready', 'active', 'linked'])) d.events.push({ at: hoursAgo(start - 90), by: maker, text: `Ready for pickup at ${maker} Phnom Penh` })
    if (after(['active', 'linked'])) d.events.push({ at: hoursAgo(start - 100), by: maker, text: 'Handed over, EV driver app switched on' })
    if (stage === 'linked') {
      const unify = i % 3 === 2
      d.chargeId = unify ? 'p-unify' : 'p-uc'
      d.ucAccount = (unify ? 'UC-' : 'U-') + (5500 + i * 3)
      const net = unify ? 'UnifyCharge' : 'Charge+'
      d.events.push({ at: hoursAgo(start - 110), by: net, text: `Linked ${net} account ${d.ucAccount}` })
    }
    return d
  })

  const chargers = STATIONS.filter((s) => s.kind === 'charge')
  const sessions: Session[] = []
  drivers
    .filter((d) => d.stage === 'linked')
    .forEach((d) => {
      const car = modelOf(d.modelId).kind === 'car'
      const n = 6 + Math.floor(r() * 10)
      for (let k = 0; k < n; k++)
        sessions.push({
          id: 'S-' + (80000 + sessions.length * 13),
          driverId: d.id,
          station: pick(chargers.filter((c) => car || c.fits)).name,
          at: hoursAgo(4 + r() * 24 * 30),
          kwh: Math.round((car ? 18 + r() * 22 : 4 + r() * 7) * 10) / 10,
        })
    })
  sessions.sort((a, b) => b.at.localeCompare(a.at))

  const onRoad = drivers.filter((d) => d.stage === 'active' || d.stage === 'linked')
  const claims: Claim[] = [
    { id: 'W-301', driverId: onRoad[0].id, issue: 'Charging port does not lock', centre: 'Grab EV Care', status: 'open', at: hoursAgo(5), cost: 45 },
    { id: 'W-298', driverId: onRoad[2].id, issue: 'Battery range lower than expected', centre: 'Battery Check Point', status: 'open', at: hoursAgo(30), cost: 0 },
    { id: 'W-290', driverId: onRoad[4].id, issue: 'Rear brake noise', centre: 'EV Partner Workshop', status: 'approved', at: hoursAgo(72), cost: 28 },
    { id: 'W-284', driverId: onRoad[1].id, issue: 'Cracked windscreen (accident)', centre: 'Grab EV Care', status: 'rejected', at: hoursAgo(140), cost: 90 },
    { id: 'W-279', driverId: onRoad[6].id, issue: 'Dashboard display flickers', centre: 'EV Partner Workshop', status: 'done', at: hoursAgo(220), cost: 60 },
    { id: 'W-277', driverId: onRoad[3].id, issue: 'Air conditioning weak', centre: 'EV Partner Workshop', status: 'open', at: hoursAgo(50), cost: 120 },
  ]

  const settlements: Settlement[] = [
    { id: 'ST-ABA-11', partnerId: 'p-aba', period: 'November 2026', currency: 'USD', direction: 'to_partner', status: 'paid', lines: [{ label: 'Daily repayments collected from driver earnings', amount: 9310 }, { label: 'Missed days carried over', amount: -180 }] },
    { id: 'ST-ABA-12', partnerId: 'p-aba', period: 'December 2026 (to date)', currency: 'USD', direction: 'to_partner', status: 'draft', lines: [{ label: 'Daily repayments collected from driver earnings', amount: 3420 }] },
    { id: 'ST-BYD-11', partnerId: 'p-byd', period: 'November 2026', currency: 'USD', direction: 'to_partner', status: 'confirmed', lines: [{ label: 'Rental fleet vehicles (2 × BYD Dolphin)', amount: 49800 }, { label: 'Warranty jobs', amount: 120 }] },
    { id: 'ST-OI-11', partnerId: 'p-oinion', period: 'November 2026', currency: 'USD', direction: 'to_partner', status: 'paid', lines: [{ label: 'Rental fleet vehicles (4 × ONiON EV tuk-tuk)', amount: 19200 }, { label: 'Warranty jobs', amount: 133 }] },
    { id: 'ST-OI-12', partnerId: 'p-oinion', period: 'December 2026 (to date)', currency: 'USD', direction: 'to_partner', status: 'draft', lines: [{ label: 'Rental fleet vehicles (2 × ONiON EV tuk-tuk)', amount: 9600 }, { label: 'Warranty jobs', amount: 60 }] },
    { id: 'ST-UC-11', partnerId: 'p-uc', period: 'November 2026', currency: 'KHR', direction: 'to_partner', status: 'paid', lines: [{ label: 'Grab share of driver discount (50% of 15%)', amount: 412_875 }] },
    { id: 'ST-UC-12', partnerId: 'p-uc', period: 'December 2026 (to date)', currency: 'KHR', direction: 'to_partner', status: 'draft', lines: [{ label: 'Grab share of driver discount (50% of 15%)', amount: 131_625 }] },
  ]

  const promotions: Promotion[] = [
    { id: 'PR-11', partnerId: 'p-aba', title: 'EV Smart Loan, 5–10% a year', details: ['5–10% interest a year', 'Pay daily from your earnings', 'Approval in 2 days'], img: '/banners/smart_loan.png', status: 'live', start: '2026-11-01', end: '2027-01-31', submittedAt: hoursAgo(1000), rolledOutAt: hoursAgo(960), shown: 48210, taps: 2140, leads: 312 },
    { id: 'PR-12', partnerId: 'p-oinion', title: 'Rent an EV tuk-tuk from $5 a day', details: ['From $5 a day, no deposit', 'Stop anytime', 'Service included'], img: '/banners/pay_as_you_go.png', status: 'live', start: '2026-10-15', end: '2027-01-15', submittedAt: hoursAgo(1400), rolledOutAt: hoursAgo(1370), shown: 52990, taps: 3105, leads: 401 },
    { id: 'PR-13', partnerId: 'p-uc', title: 'Save 15% on charging', details: ['Link your Charge+ account once', 'Pay ៛637.5 instead of ៛750 per kWh', 'Every Charge+ station'], img: '/banners/charging.png', status: 'live', start: '2026-11-10', end: '2027-02-10', submittedAt: hoursAgo(800), rolledOutAt: hoursAgo(790), shown: 30120, taps: 1288, leads: 156 },
    { id: 'PR-14', partnerId: 'p-byd', title: 'BYD Dolphin for Grab drivers', details: ['Free first service at 5,000 km', 'Home charger at half price', 'Finance with ABA from 5% a year'], img: '/banners/partners/byd_dolphin.svg', status: 'review', start: '2026-12-20', end: '2027-03-20', submittedAt: hoursAgo(9), shown: 0, taps: 0, leads: 0 },
  ]

  const applications: Application[] = [
    { ref: 'GP-24817', company: 'Kampuchea Rural Bank', type: 'bank', contact: 'Sopheap Vong', email: 'sopheap@krb.example', phone: '+855 23 880 120', offer: 'EV loans for drivers outside Phnom Penh, 36–60 months', volume: '200 loans a month', submittedAt: hoursAgo(20), status: 'pending', notes: [] },
    { ref: 'GP-24790', company: 'Rumdoul EV', type: 'oem', contact: 'Kimsan Ear', email: 'kimsan@rumdoul.example', phone: '+855 12 600 440', offer: 'Locally assembled electric tuk-tuks with swappable batteries', volume: '80 vehicles a month', submittedAt: hoursAgo(120), status: 'pending', notes: [{ at: hoursAgo(70), by: 'Partnership team', text: 'Call with Kimsan. Battery swap stations in 3 districts only; asked for their 2027 rollout plan before we decide.' }] },
    { ref: 'GP-24733', company: 'PowerPoint Charging', type: 'charging', contact: 'Davuth Sar', email: 'davuth@ppcharge.example', phone: '+855 17 330 990', offer: '38 AC chargers at petrol stations along National Road 1 and 4', volume: '38 stations', submittedAt: hoursAgo(400), status: 'qualified', notes: [{ at: hoursAgo(300), by: 'Partnership team', text: 'Site visit at Kandal station: chargers fit tuk-tuks (Type 2). Agreed 12% Grab discount.' }, { at: hoursAgo(200), by: 'Partnership team', text: 'Qualified. Legal is drafting the contract.' }] },
  ]

  const members: Member[] = [
    { id: 'u1', partnerId: 'p-aba', name: 'Sovann Keat', email: 'sovann@aba.example', role: 'Admin', last: hoursAgo(1) },
    { id: 'u2', partnerId: 'p-aba', name: 'Ly Chenda', email: 'chenda@aba.example', role: 'Operator', last: hoursAgo(6) },
    { id: 'u3', partnerId: 'p-byd', name: 'Heng Rotha', email: 'rotha@byd.example', role: 'Admin', last: hoursAgo(2) },
    { id: 'u4', partnerId: 'p-oinion', name: 'Seng Kimly', email: 'kimly@oinion.example', role: 'Admin', last: hoursAgo(9) },
    { id: 'u5', partnerId: 'p-uc', name: 'Chea Sokun', email: 'sokun@chargeplus.example', role: 'Admin', last: hoursAgo(3) },
    { id: 'u6', partnerId: 'p-grab', name: 'Partnership team', email: 'ev-partners@grab.example', role: 'Admin', last: hoursAgo(0.2) },
    { id: 'u7', partnerId: 'p-hattha', name: 'Sokha Chan', email: 'sokha@hattha.example', role: 'Admin', last: hoursAgo(2) },
    { id: 'u8', partnerId: 'p-wbf', name: 'Dara Mey', email: 'dara@wbfinance.example', role: 'Admin', last: hoursAgo(20) },
    { id: 'u9', partnerId: 'p-thada', name: 'Vanna Thach', email: 'vanna@thada.example', role: 'Admin', last: '' },
  ]

  return {
    settings: structuredClone(DEFAULT_SETTINGS),
    partners: [...PARTNERS.map((p) => ({ ...p })), ...onboardingPartners()],
    drivers,
    sessions,
    claims,
    settlements,
    promotions,
    applications,
    members,
    stations: Object.fromEntries(chargers.map((c) => [c.id, c.free !== 0])),
    models: MODELS.map((m) => ({ ...m })),
    version: DB_VERSION,
  }
}
