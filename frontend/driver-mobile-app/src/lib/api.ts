// What the server (backend/server) gives this driver, and how to ask it for something.
// The sign-in is a cookie the phone or browser keeps by itself; the app never sees it.
import { Platform } from 'react-native'
import type { Kind, MakerPlan, Model, Offer, Product } from '@/data/loans'
import { MOCK } from '@/data/sample'
import { mockApi } from './mock'

export type Vehicle = 'tuktuk' | 'moto' | 'car'

/** What Grab knows about the driver. It comes with the account; nobody has to ask for it. */
export type GrabRecord = {
  grabMonths: number
  tripsPerMonth: number
  rating: number
  avgMonthly: number
  avgDaily: number
  /** What the driver already pays a day for an EV they have */
  owedDaily?: number
  monthly: { month: string; earnings_usd: number }[]
  checkedAt: string
}
export type Profile = {
  name: string
  phone: string
  grabDriverId: string | null // null only when Grab has no record
  area: string
  vehicle: Vehicle
  record: GrabRecord | null
}

export type Stage = 'bank_review' | 'maker_review' | 'declined' | 'cancelled' | 'ordered' | 'prep' | 'ready' | 'active' | 'stopped' | 'returned'
export type Status = 'sent_to_bank' | 'bank_review' | 'sent_to_maker' | 'approved' | 'ordered' | 'preparing' | 'ready' | 'handed_over' | 'rejected' | 'cancelled' | 'stopped'

/** What the driver paid since the handover, as the bank or EV maker entered it. */
export type Repayment = {
  daily: number
  total: number | null // null for rent, which has no end
  paid: number
  left: number | null
  behind: number
  payments: { id: number; date: string; amount: number; reference: string | null }[]
}

/** One request to a bank or an EV maker. */
export type Request = {
  id: string
  plan: 'loan' | MakerPlan
  stage: Stage
  partner: string
  bankId: string | null
  bank: string
  makerId: string
  maker: string
  productId: string | null
  modelId: string
  model: string
  kind: Kind
  loan: { amount: number; term: number; rate: number | null; daily: number; reason: string | null; payoutDate: string | null; signedOn?: string | null } | null
  offer: { daily: number; months: number | null; trialDays: number; deposit: number; reason: string | null; decided: boolean } | null
  handover: { date: string; plate: string | null } | null
  repayment: Repayment | null
  canCancel: boolean
  /** How many photos of papers the driver sent along */
  photos?: number
  /** Which places have a photo on the server */
  sentSlots?: string[]
  sentAt: string
  updatedAt: string
  events: { at: string; status: Status }[]
}

export type DriverView = { profile: Profile; requests: Request[]; products: Product[]; models: Model[]; offers: Offer[] }

/** A button the assistant shows. It opens a page; it never sends anything itself. */
export type AgentAction =
  | { type: 'loan'; productId: string; modelId: string; term: number; partner: string; model: string; dailyLow: number; daily: number }
  | { type: 'offer'; offerId: string; plan: MakerPlan; partner: string; model: string; dailyLow: number; daily: number }
  | { type: 'page'; page: 'my_request' | 'earnings' | 'charging' | 'breakdown' | 'support' }
/** What the agent did before it answered, shown to the driver. */
export type AgentStep = 'earnings' | 'offers' | 'compare' | 'costs' | 'draft' | 'status' | 'rules'
/** One choice, by its ids only: the app works out every price itself. */
export type AgentPick = { plan: 'loan'; productId: string; modelId: string; term: number } | { plan: MakerPlan; modelId: string }
export type AgentCard = { kind: 'options'; picks: AgentPick[] } | { kind: 'draft'; pick: AgentPick } | { kind: 'status' }
/** `steps`, `card` and `at` (when, in ms) come from the made-up agent for now; the backend's one sends only `actions`. */
export type AgentTurn = { question: string; reply: string; actions: AgentAction[]; steps?: AgentStep[]; card?: AgentCard; at?: number; /** The AI that answered, while trying the app */ by?: string }
/** `company` gets the driver's questions. null: the assistant is off. */
export type AgentChat = { company: 'google' | 'anthropic' | null; turns: AgentTurn[] }

export type SignUp = { name: string; phone: string; area: string; vehicle: Vehicle; password: string }

export type RegisterForm = { firstName: string; lastName: string; phone: string; city: string; vehicle: Vehicle; agreed: boolean }
/** The server sent a text message. In the demo it also hands the code back, to show in the test panel. */
export type CodeSent = { sentTo: string; resendIn: number; demoCode?: string }

/** `status` 0 means the server could not be reached. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

// In a browser the app is at the server's own address. A phone app needs to know it: see README.md.
const SITE = (process.env.EXPO_PUBLIC_SITE_URL ?? '').replace(/\/$/, '')
const BASE = `${Platform.OS === 'web' ? '' : SITE}/api/driver`

export async function api<T>(path: string, body?: object): Promise<T> {
  if (MOCK) return mockApi<T>(path, body)
  let r: Response
  try {
    r = await fetch(BASE + path, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new ApiError('No connection. Check your internet and try again.', 0)
  }
  const answer = await r.json().catch(() => null)
  if (!r.ok || !answer) throw new ApiError(answer?.error ?? 'Something went wrong. Try again.', r.status)
  return answer
}

/** Sends one photo of one paper for a loan request. */
export async function sendPaper(requestId: string, slot: string, uri: string): Promise<void> {
  if (MOCK) return
  const photo = await (await fetch(uri)).blob()
  const r = await fetch(`${BASE}/paper?request=${encodeURIComponent(requestId)}&slot=${slot}`, { method: 'POST', body: photo })
  if (!r.ok) throw new ApiError((await r.json().catch(() => null))?.error ?? 'A photo did not send. Try again.', r.status)
}
