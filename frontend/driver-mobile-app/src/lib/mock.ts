// The server, made up: every answer the app needs, without a backend. Used while MOCK is on (data/sample).
// It keeps one driver on this phone or browser, who Grab has already checked. The bank and the EV maker "answer" by themselves after some seconds.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { makerDaily, packageOf, type MakerPlan } from '@/data/loans'
import { SAMPLE, sampleRecord } from '@/data/sample'
import { ApiError, type AgentChat, type DriverView, type Profile, type RegisterForm, type Request, type SignUp, type Stage, type Status } from './api'
import type { Lang } from './i18n'
import { askDevAgent } from './dev-agent'
import { answer } from './mock-agent'

const CODE = '123456'
/** What happens to a request, and after how many seconds. Picking up the EV waits for the tester. */
const LOAN: [Status, number][] = [['sent_to_bank', 0], ['bank_review', 5], ['approved', 15], ['preparing', 25], ['ready', 35]]
const RENT: [Status, number][] = [['sent_to_maker', 0], ['approved', 10], ['preparing', 20], ['ready', 30]]
const STAGE: Record<Status, Stage> = {
  sent_to_bank: 'bank_review', bank_review: 'bank_review', sent_to_maker: 'maker_review', approved: 'ordered', ordered: 'ordered',
  preparing: 'prep', ready: 'ready', handed_over: 'active', rejected: 'declined', cancelled: 'cancelled', stopped: 'stopped',
}

type Asked = { id: string; plan: 'loan' | MakerPlan; productId: string | null; modelId: string; term: number; photos?: number; at: number; cancelledAt?: number; pickedUpAt?: number }
type State = { in: boolean; profile: Omit<Profile, 'record'>; checked: number; asked: Asked[]; turns: AgentChat['turns']; earns?: number }

/** `checked`: when Grab checked the driver, in ms. A new account counts as checked at once, so there is no waiting step. */
const firstState = (): State => ({ in: true, profile: { name: 'Dara Sok', phone: '+85512345678', grabDriverId: 'KH-DEMO-01', area: 'Phnom Penh', vehicle: 'tuktuk' }, checked: 0, asked: [], turns: [] })

const KEY = 'mock-server'
/** Accounts saved by an older version: with a check to wait for, or a request for a loan that is gone. */
const ready = (s: State): State => ({ ...s, checked: s.checked ?? 0, asked: s.asked.filter((a) => !a.productId || SAMPLE.products.some((p) => p.id === a.productId)) })
let loading: Promise<State> | null = null
const load = () => (loading ??= AsyncStorage.getItem(KEY).then((s) => (s ? ready(JSON.parse(s) as State) : firstState()), firstState))
async function save(next: State) {
  loading = Promise.resolve(next)
  await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {})
}

const no = (text: string, status = 400) => new ApiError(text, status)
const iso = (ms: number) => new Date(ms).toISOString()

function requestOf(a: Asked): Request {
  const model = SAMPLE.models.find((m) => m.id === a.modelId)!
  const offer = SAMPLE.offers.find((o) => o.modelId === a.modelId)!
  const product = SAMPLE.products.find((p) => p.id === a.productId)
  const end = a.cancelledAt ?? Date.now()
  const events = (product ? LOAN : RENT).map(([status, s]) => ({ status, at: a.at + s * 1000 })).filter((e) => e.at <= end)
  if (a.cancelledAt) events.push({ status: 'cancelled', at: a.cancelledAt })
  if (a.pickedUpAt) events.push({ status: 'handed_over', at: a.pickedUpAt })
  const last = events[events.length - 1]
  const decided = events.some((e) => e.status === 'approved')
  const k = product && packageOf(product, model, a.term, null, sampleRecord())
  const daily = k ? k.high : makerDaily(offer, a.plan as MakerPlan)
  const months = k ? a.term : a.plan === 'rtb' ? offer.rtb!.months : null
  const total = months === null ? null : Math.round(daily * 30 * months * 100) / 100
  return {
    id: a.id,
    plan: a.plan,
    stage: STAGE[last.status],
    partner: product ? product.bank : model.maker,
    bankId: product?.bankId ?? null,
    bank: product?.bank ?? '',
    makerId: model.makerId,
    maker: model.maker,
    productId: a.productId,
    modelId: model.id,
    model: model.name,
    kind: model.kind,
    loan: k ? { amount: k.loan, term: a.term, rate: decided ? product.rateMax : null, daily, reason: null, payoutDate: decided ? iso(a.at + 3 * 864e5) : null } : null,
    offer: k ? null : { daily, months, trialDays: offer.trialDays, deposit: offer.deposit, reason: null, decided },
    handover: a.pickedUpAt ? { date: iso(a.pickedUpAt), plate: '2AB-1234' } : null,
    repayment: a.pickedUpAt ? { daily, total, paid: daily, left: total === null ? null : total - daily, behind: 0, payments: [{ id: 1, date: iso(a.pickedUpAt), amount: daily, reference: null }] } : null,
    photos: a.photos,
    canCancel: ['sent_to_bank', 'bank_review', 'sent_to_maker'].includes(last.status),
    sentAt: iso(a.at),
    updatedAt: iso(last.at),
    events: events.map((e) => ({ ...e, at: iso(e.at) })),
  }
}

const ended = (r: Request) => ['cancelled', 'declined', 'active', 'stopped', 'returned'].includes(r.stage)

function viewOf(s: State): DriverView {
  return {
    profile: { ...s.profile, grabDriverId: s.profile.grabDriverId ?? 'KH-DEMO-02', record: sampleRecord(s.checked, s.earns) },
    requests: s.asked.map(requestOf),
    products: SAMPLE.products,
    models: SAMPLE.models,
    offers: SAMPLE.offers,
  }
}

function ask(s: State, m: { plan: 'loan' | MakerPlan; productId?: string; modelId: string; term?: number; papers?: string[] }): State {
  const record = sampleRecord(s.checked, s.earns)
  if (s.asked.some((a) => !ended(requestOf(a)))) throw no('You already sent a request. Wait for the answer first.')
  const model = SAMPLE.models.find((x) => x.id === m.modelId)
  if (!model) throw no('This EV is not available now.')
  const product = m.plan === 'loan' ? SAMPLE.products.find((p) => p.id === m.productId) : undefined
  if (m.plan === 'loan' && (!product || packageOf(product, model, m.term!, null, record).fails.length)) throw no('You cannot get this loan yet. See what the bank asks for.')
  const at = Date.now()
  return { ...s, asked: [{ id: `mock-${at}`, plan: m.plan, productId: product?.id ?? null, modelId: model.id, term: m.term ?? 0, photos: m.papers?.length, at }, ...s.asked] }
}

/* ---------- What the app can ask the server ---------- */
const hide = (phone: string) => `***${phone.slice(-4)}`
const sms = (phone: string) => ({ sentTo: hide(phone), resendIn: 30, demoCode: CODE })
const rightCode = (code: string) => {
  if (code !== CODE) throw no('The code is not right. Check it and try again.')
}

async function handle(path: string, body: unknown): Promise<unknown> {
  const s = await load()
  switch (path) {
    case '/register/start':
    case '/login/start':
      return sms((body as { phone: string }).phone)
    case '/register/finish': {
      const f = body as RegisterForm & { code: string }
      rightCode(f.code)
      await save({ in: true, profile: { name: `${f.firstName} ${f.lastName}`.trim(), phone: f.phone, grabDriverId: null, area: f.city, vehicle: 'tuktuk' }, checked: Date.now(), asked: [], turns: [] })
      return {}
    }
    case '/signup': {
      const f = body as SignUp
      await save({ in: true, profile: { name: f.name, phone: f.phone, grabDriverId: null, area: f.area, vehicle: f.vehicle }, checked: Date.now(), asked: [], turns: [] })
      return {}
    }
    // Any phone number or password signs in, as the driver Grab already checked
    case '/login/code':
      rightCode((body as { code: string }).code)
      await save(firstState())
      return {}
    case '/login':
      await save(firstState())
      return {}
  }
  if (!s.in) throw no('Sign in first.', 401)
  const change = async (next: State) => {
    await save(next)
    return viewOf(next)
  }
  switch (path) {
    case '':
      return viewOf(s)
    case '/logout':
      await save({ ...s, in: false })
      return {}
    case '/password':
      return {}
    case '/profile':
      return change({ ...s, profile: { ...s.profile, ...(body as object) } })
    case '/apply':
      return change(ask(s, body as Parameters<typeof ask>[1]))
    case '/cancel': {
      const { id } = body as { id: string }
      const a = s.asked.find((x) => x.id === id)
      if (!a || !requestOf(a).canCancel) throw no('They already answered this request.')
      return change({ ...s, asked: s.asked.map((x) => (x === a ? { ...x, cancelledAt: Date.now() } : x)) })
    }
    // Test panel: the driver picks up the EV that is ready
    case '/mock/pickup': {
      const a = s.asked.find((x) => requestOf(x).stage === 'ready')
      if (!a) throw no('No EV is ready yet. Apply first, then wait about 35 seconds.')
      return change({ ...s, asked: s.asked.map((x) => (x === a ? { ...x, pickedUpAt: Date.now() } : x)) })
    }
    // Test panel: a driver who earns more or less a month
    case '/mock/earnings':
      return change({ ...s, earns: (body as { monthly: number }).monthly })
    case '/agent': {
      if (!body) return { company: 'google', turns: s.turns }
      const { text, lang } = body as { text: string; lang: Lang }
      const view = viewOf(s)
      // A real AI when `npm start` has a key for it, else the ready-made answers
      const said = (await askDevAgent(text, lang, view, s.turns)) ?? answer(text, lang, view, s.turns)
      const next = { ...(await load()), turns: [...s.turns, { question: text, ...said }] }
      await save(next)
      return { company: 'google', turns: next.turns }
    }
    case '/agent/clear':
      await save({ ...s, turns: [] })
      return { company: 'google', turns: [] }
  }
  throw no('Something went wrong. Try again.', 404)
}

export async function mockApi<T>(path: string, body?: object): Promise<T> {
  // Long enough to see the button say "Sending…"
  if (body) await new Promise((done) => setTimeout(done, 400))
  return (await handle(path, body)) as T
}
