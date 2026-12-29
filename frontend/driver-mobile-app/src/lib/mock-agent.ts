// The agent for the made-up version of the app. It follows fixed rules, so the screens can be tried without an AI or a backend.
// With MOCK off, the real one answers instead: backend/server/agent.mjs.
import { usd, usd2 } from '@/data/loans'
import { optionsFor, type Option } from '@/data/options'
import { ENERGY_A_DAY } from '@/data/sample'
import { currentOf, inProgress } from '@/data/requests'
import type { AgentCard, AgentChat, AgentStep, DriverView } from './api'
import { translate, type Lang } from './i18n'

type Turn = AgentChat['turns'][number]

const KIND = { tuktuk: 'tuk-tuk', moto: 'moto', car: 'car' } as const
const ASKS = {
  cancel: /cancel|withdraw|បោះបង់/,
  dayOff: /miss|sick|day off|\blate\b|holiday|\brest\b|ខក|ឈប់|ឈឺ|យឺត/,
  status: /status|where|my request|progress|happening|ដល់ណា/,
  papers: /paper|document|\bbring\b|ឯកសារ/,
  save: /fuel|petrol|\bgas\b|\blpg\b|save|charg|សាំង|ហ្គាស|សន្សំ|សាក/,
  apply: /apply|application|sign me up|ដាក់ពាក្យ/,
  // Asking what there is, not asking for one: show the packages first
  explore: /(what|which|show|see|explore|list).*(loan|package|plan|afford|apply)|afford|can i (apply|get)|តើ.*កម្ចី/,
  own: /rent|\bown\b|ជួល/,
  less: /less|lower|smaller|longer|តិចជាង|វែងជាង/,
  best: /best|which|compare|loan|find|cheap|ល្អ|ណា|ប្រៀបធៀប|កម្ចី|ថោក/,
}
const budgetIn = (s: string) => {
  const m = s.match(/\$\s*(\d+(?:\.\d+)?)/) ?? s.match(/(\d+(?:\.\d+)?)\s*(?:\$|dollar|usd|a day|per day|ដុល្លារ)/)
  return m ? Number(m[1]) : null
}
const monthsIn = (s: string) => {
  const m = s.match(/(\d{2})\s*(?:month|mo\b|ខែ)/)
  return m ? Number(m[1]) : null
}

/** `last`: the choice on the last card, so "a longer one" or "apply for it" is about that one. */
export function answer(text: string, lang: Lang, view: DriverView, turns: Turn[]): Omit<Turn, 'question'> {
  const t = (en: string, vars?: Record<string, string | number>) => translate(lang, en, vars)
  const say = (reply: string, steps: AgentStep[] = [], card?: AgentCard) => ({ reply, steps, card, actions: [], at: Date.now() })
  const s = text.toLowerCase().replace(/[០-៩]/g, (d) => String(d.charCodeAt(0) - 0x17e0))
  const is = (k: keyof typeof ASKS) => ASKS[k].test(s)
  const { record, vehicle } = view.profile
  const request = currentOf(view.requests)
  const open = !!request && (inProgress(request) || request.stage === 'active')
  const status: AgentCard = { kind: 'status' }

  if (is('cancel'))
    return open ? say(t('Only you can cancel. Open your request below. If they are still checking, the cancel button is at the bottom.'), ['status'], status) : say(t('You have no request open. I can find a loan and prepare one for you.'))
  if (is('dayOff')) return say(t('You still pay on days you do not drive. Before you stop, call {b} and ask what you can do.', { b: open ? request.partner : t('the bank or EV maker') }), ['rules'])
  if (is('papers')) return say(t('Add photos in the app: your ID card or passport, family book or residence book, driving licence, and your face. Grab sends your earnings report. After the bank says yes, take the original papers there.'), ['rules'])
  if (open && (is('status') || is('apply') || is('explore') || is('best') || budgetIn(s) || monthsIn(s)))
    return say(t(is('status') ? 'Here is where your request is now.' : "You already have a request, so I can't start another one."), ['status'], status)
  if (is('status')) return say(t('You have no request open. I can find a loan and prepare one for you.'), ['status'])
  if (!record) return { ...say(t('Your Grab record was not found. Contact Grab.'), ['earnings']), actions: [{ type: 'page', page: 'my_request' }] }

  // The same EV as on Try out EV: the cheapest of the kind they drive
  const model = view.models.filter((m) => m.kind === KIND[vehicle]).sort((a, b) => a.price - b.price)[0]
  const { best, all } = model ? optionsFor(model, view, record) : { best: [], all: [] }
  if (!best.length) return say(t('I found no loan that fits you now. You can look at rentals on Try out EV.'), ['earnings', 'offers'])

  const show = (list: Option[]): AgentCard => ({ kind: 'options', picks: list.map((o) => o.pick) })
  const same = (o: Option, p: Option) => o.partner === p.partner && o.pick.plan === p.pick.plan
  const lastCard = turns.findLast((x) => x.card && x.card.kind !== 'status')?.card
  const lastPick = lastCard?.kind === 'draft' ? lastCard.pick : lastCard?.kind === 'options' ? lastCard.picks[0] : null
  const months = monthsIn(s)
  const budget = budgetIn(s)
  // "ABA" is enough for ABA Bank
  const named = best.filter((o) => new RegExp(`\\b${o.partner.split(' ')[0].toLowerCase()}\\b`).test(s))
  const chosen = (named.length ? named[0] : null) ?? all.find((o) => lastPick && JSON.stringify(o.pick) === JSON.stringify(lastPick)) ?? best[0]

  if (is('save')) {
    const { fuel, charging } = ENERGY_A_DAY
    return say(t('Fuel costs you about {f} a day. Charging is about {c}. That leaves {d} a day to put towards a payment of {n}.', { f: usd2(fuel), c: usd2(charging), d: usd2(fuel - charging), n: usd2(chosen.high) }), ['earnings', 'costs'])
  }
  // Asked for a length their earnings do not allow, or the lender does not have
  const lengths = all.filter((o) => same(o, chosen)).map((o) => o.months)
  if (months && !lengths.includes(months)) return say(t('With what you earn, {o} offers {l} months.', { o: chosen.partner, l: lengths.join(', ') }), ['earnings', 'offers'], show([chosen]))
  if (is('apply') && !is('explore')) {
    const o = (months && all.find((x) => same(x, chosen) && x.months === months)) || chosen
    return say(t(o.pick.plan === 'loan' ? 'Your request to {b} is ready. Check it, then add photos of your papers. I have not sent anything yet.' : 'Your request to {b} is ready. Check it, tick the box, then tap Send. I have not sent anything yet.', { b: o.partner }), ['earnings', 'compare', 'draft'], { kind: 'draft', pick: o.pick })
  }
  if (budget) {
    // Of everything within the budget, the one that costs least in total
    const fits = all.filter((o) => o.high <= budget).sort((a, b) => a.total! - b.total!)[0]
    const o = fits ?? [...all].sort((a, b) => a.high - b.high)[0]
    const vars = { b: usd2(budget), o: o.partner, n: usd2(o.high), m: o.months!, t: usd(o.total!) }
    return say(
      t(fits ? 'Yes, {b} a day is enough. With {o} over {m} months you pay at most {n} a day, about {t} in total. That is the lowest total within your limit.' : 'Nothing fits {b} a day. The smallest payment is up to {n} a day: {o} over {m} months, about {t} in total.', vars),
      ['earnings', 'offers', 'compare'],
      show([o]),
    )
  }
  if (months || is('less')) {
    const list = all.filter((o) => same(o, chosen))
    const o = months ? list.find((x) => x.months === months) : [...list].sort((a, b) => a.high - b.high)[0]
    if (!o) return say(t('With what you earn, {o} offers {l} months.', { o: chosen.partner, l: lengths.join(', ') }), ['offers'])
    return say(t('Over {m} months you pay at most {n} a day, about {t} in total.', { m: o.months!, n: usd2(o.high), t: usd(o.total!) }), ['costs'], show([o]))
  }
  if (is('own')) {
    const rtb = best.find((o) => o.pick.plan === 'rtb')
    const loan = best.find((o) => o.pick.plan === 'loan')
    if (rtb && loan) {
      const more = rtb.total! - loan.total!
      return say(
        t(more < 0 ? 'Rent to buy costs about {d} less in total than the loan from {o}.' : 'Rent to buy costs about {d} more in total than the loan from {o}. But you do not need a bank.', { d: usd(Math.abs(more)), o: loan.partner }),
        ['offers', 'compare'],
        show(more < 0 ? [rtb, loan] : [loan, rtb]),
      )
    }
  }
  if (is('best') || is('explore')) {
    const o = best[0]
    const least = best.every((x) => o.total! <= x.total!)
    const text = least ? 'I compared {c} choices. {o} costs the least in total. You pay at most {n} a day, about {s}% of what you earn.' : 'I compared {c} choices. {o} says it lends for this kind of EV. You pay at most {n} a day, about {s}% of what you earn. Other banks may cost less, but ask them first.'
    return say(t(text, { c: best.length, o: o.partner, n: usd2(o.high), s: Math.round(o.share * 100) }), ['earnings', 'offers', 'compare'], show(best.slice(0, 3)))
  }
  return say(t('I can help with EV loans, your request and your payments. Tell me what you need, or pick one below.'))
}
