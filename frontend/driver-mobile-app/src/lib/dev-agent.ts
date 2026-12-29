// While you work on the app (npm start), a real AI can answer the EV agent: see dev/agent.mjs. This file gets the made-up
// driver's facts ready for it, without name, phone or Grab ID, and turns its answer into the cards of the app.
import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { rankPackages } from '@/data/loans'
import { optionOf, optionsFor, type Option } from '@/data/options'
import { currentOf, inProgress } from '@/data/requests'
import { ENERGY_A_DAY } from '@/data/sample'
import { ApiError, type AgentAction, type AgentCard, type AgentStep, type AgentTurn, type DriverView } from './api'
import { translate, type Lang } from './i18n'

type Answer = { off?: true; error?: string; reply: string; steps: AgentStep[]; pages: Extract<AgentAction, { type: 'page' }>['page'][]; card: { kind: 'options'; ids: string[] } | { kind: 'draft'; id: string } | { kind: 'status' } | null }

const cents = (n: number) => Math.round(n * 100) / 100
const PLAN = { loan: 'bank loan', rent: 'rent, give it back any time', rtb: 'rent to buy' }

/** All choices with an id each, and what the AI may know about the driver. */
function factsOf(view: DriverView) {
  const { record, vehicle } = view.profile
  const options: Option[] = record ? view.models.flatMap((m) => [...optionsFor(m, view, record).all, optionOf({ plan: 'rent', modelId: m.id }, view, record)].filter((o) => o !== null)) : []
  const byId = new Map(options.map((o, i) => [`c${i + 1}`, o]))
  const request = currentOf(view.requests)
  return {
    byId,
    facts: {
      account: {
        has_grab_record: !!record,
        drives_now: vehicle,
        months_with_grab: record?.grabMonths ?? null,
        rating: record?.rating ?? null,
        average_daily_earnings_usd: record?.avgDaily ?? null,
        fuel_cost_a_day_usd: cents(ENERGY_A_DAY.fuel),
        ev_charging_cost_a_day_usd: cents(ENERGY_A_DAY.charging),
        has_open_request: !!request && (inProgress(request) || request.stage === 'active'),
        requests: view.requests.map((r) => ({ plan: PLAN[r.plan], to: r.partner, ev: r.model, status: r.stage, driver_can_cancel: r.canCancel })),
      },
      choices: [...byId].map(([id, o]) => ({
        id,
        plan: PLAN[o.pick.plan],
        from: o.partner,
        ev: o.model.name,
        vehicle_type: o.model.kind,
        range_km: o.model.range,
        daily_usd: { lowest: cents(o.low), highest: cents(o.high) },
        pay_first_usd: Math.round(o.first),
        months: o.months,
        about_total_usd: o.total && Math.round(o.total),
        share_of_earnings_pct: Math.round(o.share * 100),
        interest_pct_a_year: o.rate,
        interest_is_our_estimate_bank_did_not_publish_it: o.estimate,
        bank_says_it_lends_for_this_vehicle_else_driver_must_ask_first: o.lends,
      })),
      refused: record ? view.models.flatMap((m) => rankPackages(view.products, m, null, record).other.map((k) => ({ from: k.product.bank, ev: m.name, why: k.fails.map(([text, vars]) => translate('en', text, vars)) }))) : [],
    },
  }
}

/** What an earlier answer showed, in words the AI understands. */
function shownIn(card: AgentCard | undefined, byId: Map<string, Option>) {
  if (!card || card.kind === 'status') return undefined
  const picks = card.kind === 'draft' ? [card.pick] : card.picks
  const ids = picks.flatMap((p) => [...byId].filter(([, o]) => JSON.stringify(o.pick) === JSON.stringify(p)).map(([id]) => id))
  return ids.length ? `${card.kind === 'draft' ? 'the filled-in request for' : 'choices'} ${ids.join(', ')}` : undefined
}

/** null: there is no AI here (a built app, or no key), so the ready-made answers are used. */
export async function askDevAgent(text: string, lang: Lang, view: DriverView, turns: AgentTurn[]): Promise<Omit<AgentTurn, 'question'> | null> {
  if (!__DEV__) return null
  const host = Platform.OS === 'web' ? '' : Constants.expoConfig?.hostUri && `http://${Constants.expoConfig.hostUri}`
  if (host === undefined) return null
  const { byId, facts } = factsOf(view)
  const history = turns.map((x) => ({ question: x.question, reply: x.reply, shown: shownIn(x.card, byId) }))
  let r: Response
  try {
    r = await fetch(`${host}/dev/agent`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang, history, facts }) })
  } catch {
    return null
  }
  const a: Answer | null = await r.json().catch(() => null)
  if (!a || a.off) return null
  if (!r.ok) throw new ApiError(a.error ?? 'Something went wrong. Try again.', r.status)
  const pick = (id: string) => byId.get(id)!.pick
  const card: AgentCard | undefined = !a.card ? undefined : a.card.kind === 'options' ? { kind: 'options', picks: a.card.ids.map(pick) } : a.card.kind === 'draft' ? { kind: 'draft', pick: pick(a.card.id) } : { kind: 'status' }
  return { reply: a.reply, steps: a.steps, card, actions: a.pages.map((page) => ({ type: 'page' as const, page })), at: Date.now(), by: 'Gemini' }
}
