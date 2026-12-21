// Link to the Grab website (the partner portal, `npm run dev` in the project root, port 5180).
// The driver's request goes there, and Grab, the bank, the maker and the charging partner move it along.
import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { DEFAULT_SETTINGS, type AppSettings } from '@/data/partners'
import { SAMPLE_MODELS, SAMPLE_OFFERS, SAMPLE_PRODUCTS, makerDaily, type MakerPlan, type Model, type Offer, type Package, type Product } from '@/data/loans'

export type Stage = 'lead' | 'bank_review' | 'maker_review' | 'declined' | 'ordered' | 'prep' | 'ready' | 'active' | 'linked'

/** This app's driver as the Grab website keeps it (same fields as src/partner/data.ts). */
export type PortalDriver = {
  id: string
  name: string
  phone: string
  area: string
  tenure: number
  rating: number
  trips30: number
  avgDaily: number
  plan: 'loan' | MakerPlan
  stage: Stage
  bankId?: string
  loan?: { amount: number; term: number; rate?: number; reason?: string; docsRequested?: boolean; decidedAt?: string }
  makerId?: string
  offer?: { daily: number; months?: number; trialDays: number; deposit: number; reason?: string; decidedAt?: string }
  modelId: string
  ucAccount?: string
  chargeId?: string
  updatedAt: string
  events: { at: string; by: string; text: string }[]
}

/** The driver plus the names the app shows: which bank and which maker. */
export type PortalView = { driver: PortalDriver | null; bank: string; maker: string; settings: AppSettings; products: Product[]; models: Model[]; offers: Offer[] }

export const APP_DRIVER_ID = 'D-APP'
const TUKTUK = 'm-tuk'

const host = Platform.OS === 'web' ? globalThis.location?.hostname : Constants.expoConfig?.hostUri?.split(':')[0]
const URL = `http://${host || 'localhost'}:5180/api/db`

type Terms = Omit<Product, 'id' | 'bankId' | 'bank'>
type Db = {
  settings?: Partial<AppSettings>
  drivers: PortalDriver[]
  partners: { id: string; name: string }[]
  models: (Omit<Model, 'maker'> & { maker: string })[]
  loanProducts?: { id: string; bankId: string; live?: Terms; status: string }[]
  makerOffers?: (Omit<Offer, 'maker'> & { status: string })[]
}

async function call(body?: object): Promise<{ db: Db | null } | null> {
  try {
    // plain text keeps the browser from sending a pre-check request first
    const r = await fetch(URL, body ? { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) } : undefined)
    return r.ok ? await r.json() : null
  } catch {
    return null
  }
}

const name = (db: Db, id?: string) => db.partners.find((p) => p.id === id)?.name ?? ''

function view(db: Db | null): PortalView | null {
  if (!db) return null
  const driver = db.drivers.find((d) => d.id === APP_DRIVER_ID) ?? null
  const model = db.models.find((m) => m.id === (driver?.modelId ?? TUKTUK))
  // Loan products and maker offers partners published (not paused)
  const products = (db.loanProducts ?? [])
    .filter((p) => p.live && p.status !== 'paused')
    .map((p) => ({ ...p.live!, id: p.id, bankId: p.bankId, bank: name(db, p.bankId) }))
  const models = db.models.map((m) => ({ ...m, maker: name(db, m.maker) }))
  return {
    driver,
    bank: name(db, driver?.bankId),
    maker: name(db, model?.maker),
    settings: { ...DEFAULT_SETTINGS, ...db.settings },
    products: db.loanProducts ? products : SAMPLE_PRODUCTS,
    models: models.length ? models : SAMPLE_MODELS,
    offers: db.makerOffers ? db.makerOffers.filter((o) => o.status !== 'paused').map((o) => ({ ...o, maker: name(db, o.makerId) })) : SAMPLE_OFFERS,
  }
}

export const readPortal = async () => view((await call())?.db ?? null)

const now = () => new Date().toISOString()

/** Saves the driver with one more line in its history. Returns null when the website could not be reached. */
export async function saveDriver(d: PortalDriver, text: string) {
  const at = now()
  const next = { ...d, updatedAt: at, events: [...d.events, { at, by: 'Driver app', text }] }
  return view((await call({ driver: next }))?.db ?? null)
}

/** The driver shares their income report with a lender outside the Grab website; no one here acts on it. */
export function sendReport(way: 'rent' | 'loan', partner: string, report: [string, string][], modelId = TUKTUK, type = 'Tuk-tuk') {
  const d: PortalDriver = {
    id: APP_DRIVER_ID,
    name: 'Dara Sok',
    phone: '+855 12 345 678',
    area: 'Toul Kork',
    tenure: 3.7,
    rating: 5,
    trips30: 210,
    avgDaily: 24, // about ៛96,000
    plan: way === 'loan' ? 'loan' : 'rent',
    stage: 'lead',
    modelId,
    updatedAt: now(),
    events: [],
  }
  const asked = way === 'loan' ? 'an EV loan' : 'an EV to rent'
  return saveDriver(d, `Sent the Grab income report (${report.map(([k, v]) => `${k}: ${v}`).join(', ')}). Asked for ${asked} (${type.toLowerCase()}), likes ${partner}`)
}

/** Applies for one loan package: the request goes straight to the bank, with the amount and term the driver chose. */
export function applyLoan(k: Package, report: [string, string][]) {
  const d: PortalDriver = {
    id: APP_DRIVER_ID,
    name: 'Dara Sok',
    phone: '+855 12 345 678',
    area: 'Toul Kork',
    tenure: 3.7,
    rating: 5,
    trips30: 210,
    avgDaily: 24,
    plan: 'loan',
    stage: 'bank_review', // straight to the bank: no Grab step
    bankId: k.product.bankId,
    loan: { amount: Math.round(k.loan), term: k.term },
    modelId: k.model.id,
    updatedAt: now(),
    events: [],
  }
  const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US')
  return saveDriver(
    d,
    `Applied for ${k.product.name} with ${k.product.bank}: ${k.model.name}, ${money(k.loan)} over ${k.term} months, ${money(k.down)} down. Sent the Grab income report (${report.map(([a, b]) => `${a}: ${b}`).join(', ')})`,
  )
}

const PLAN_NAME: Record<MakerPlan, string> = { rent: 'rent', rtb: 'rent to buy' }

/** Asks the maker for rent or rent to buy. The request goes straight to the maker. */
export function applyMaker(o: Offer, plan: MakerPlan, model: Model, report: [string, string][]) {
  const daily = Math.round(makerDaily(o, plan) * 100) / 100
  const d: PortalDriver = {
    id: APP_DRIVER_ID,
    name: 'Dara Sok',
    phone: '+855 12 345 678',
    area: 'Toul Kork',
    tenure: 3.7,
    rating: 5,
    trips30: 210,
    avgDaily: 24,
    plan,
    stage: 'maker_review',
    makerId: o.makerId,
    offer: { daily, months: plan === 'rent' ? undefined : o.rtb?.months, trialDays: o.trialDays, deposit: o.deposit },
    modelId: model.id,
    updatedAt: now(),
    events: [],
  }
  return saveDriver(d, `Asked ${o.maker} for ${PLAN_NAME[plan]}: ${model.name}, $${daily.toFixed(2)} a day. Sent the Grab income report (${report.map(([a, b]) => `${a}: ${b}`).join(', ')})`)
}

/** A charge at the Grab price, for the charging partner's records. */
export const addSession = (station: string, kwh: number) =>
  call({ session: { id: `S-APP-${Date.now()}`, driverId: APP_DRIVER_ID, station, at: now(), kwh } })
