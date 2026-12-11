// Link to the Grab website (the partner portal, `npm run dev` in the project root, port 5180).
// The driver's request goes there, and Grab, the bank, the maker and the charging partner move it along.
import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { DEFAULT_SETTINGS, type AppSettings } from '@/data/partners'

export type Stage = 'lead' | 'bank_review' | 'declined' | 'ordered' | 'prep' | 'ready' | 'active' | 'linked'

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
  plan: 'loan' | 'own' | 'rent'
  stage: Stage
  bankId?: string
  modelId: string
  ucAccount?: string
  chargeId?: string
  updatedAt: string
  events: { at: string; by: string; text: string }[]
}

/** The driver plus the names the app shows: which bank and which maker. */
export type PortalView = { driver: PortalDriver | null; bank: string; maker: string; settings: AppSettings }

export const APP_DRIVER_ID = 'D-APP'
const TUKTUK = 'm-tuk'

const host = Platform.OS === 'web' ? globalThis.location?.hostname : Constants.expoConfig?.hostUri?.split(':')[0]
const URL = `http://${host || 'localhost'}:5180/api/db`

type Db = { settings?: Partial<AppSettings>; drivers: PortalDriver[]; partners: { id: string; name: string }[]; models: { id: string; maker: string }[] }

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
  return { driver, bank: name(db, driver?.bankId), maker: name(db, model?.maker), settings: { ...DEFAULT_SETTINGS, ...db.settings } }
}

export const readPortal = async () => view((await call())?.db ?? null)

const now = () => new Date().toISOString()

/** Saves the driver with one more line in its history. Returns null when the website could not be reached. */
export async function saveDriver(d: PortalDriver, text: string) {
  const at = now()
  const next = { ...d, updatedAt: at, events: [...d.events, { at, by: 'Driver app', text }] }
  return view((await call({ driver: next }))?.db ?? null)
}

/** The driver's income report goes to Grab as a new request. */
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

/** A charge at the Grab price, for the charging partner's records. */
export const addSession = (station: string, kwh: number) =>
  call({ session: { id: `S-APP-${Date.now()}`, driverId: APP_DRIVER_ID, station, at: now(), kwh } })
