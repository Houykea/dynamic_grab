// Link to the web dashboards (`npm run hub`). If they are not running, the app works on its own.
import Constants from 'expo-constants'
import { Platform } from 'react-native'

export type Repair = { id: string; problem: string; status: 'requested' | 'booked' | 'done' }

export type DriverStatus = {
  name: string
  plan: string
  credit: number
  minWallet: number
  owed: number
  lateDays: number
  fund: number
}

export type Shared = { discount: number | null; driver: DriverStatus | null; repair: Repair | null }

const host = Platform.OS === 'web' ? globalThis.location?.hostname : Constants.expoConfig?.hostUri?.split(':')[0]
const URL = `http://${host || 'localhost'}:5190/api/shared`

async function call(body?: Partial<Shared>): Promise<Shared | null> {
  try {
    // plain text keeps the browser from sending a pre-check request first
    const r = await fetch(URL, body ? { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) } : undefined)
    return r.ok ? await r.json() : null
  } catch {
    return null
  }
}

export const readShared = () => call()
export const writeShared = (patch: Partial<Shared>) => call(patch)
