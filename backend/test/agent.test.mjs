// The assistant, with a stand-in for the AI: no server, database or API key needed.
// Run: node --test backend/test/agent.test.mjs   (after npm install in backend/api)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createAgent, runTool } from '../server/agent.mjs'
import { chooseAI, gemini } from '../server/ai.mjs'
import { compareOptions, loanOption } from '../server/options.mjs'

const model = { id: 'm1', makerId: 'mk', maker: 'Maker', kind: 'tuk-tuk', name: 'E-Tuk', range: 100, battery: 8, warranty: 96, price: 4800 }
const product = { id: 'p1', bankId: 'b', bank: 'Bank', name: 'Loan', kinds: ['tuk-tuk'], amountMax: 6000, rateMin: 7, rateMax: 9, months: [24, 36, 48], downPct: 10, approvalDays: 3, rules: { grabMonths: 6, minRating: 4.5, maxShare: 0.4, minEarnings: 300 }, docs: ['id'] }
const offer = { id: 'm1', makerId: 'mk', maker: 'Maker', modelId: 'm1', rent: { daily: 5 }, rtb: { daily: 6.2, months: 30 }, trialDays: 3, deposit: 50 }
const record = { grabMonths: 24, tripsPerMonth: 200, rating: 4.8, avgMonthly: 450, avgDaily: 15, monthly: [] }
const viewWith = (o = {}) => ({
  profile: { name: 'SECRET-NAME', phone: '+85512345678', grabDriverId: 'KH-123456', area: 'Toul Kork', vehicle: 'tuktuk', status: 'verified', note: null, record, ...o.profile },
  requests: o.requests ?? [], products: [product], models: [model], offers: [offer],
})
const request = (stage) => ({ plan: 'loan', stage, bank: 'Bank', maker: 'Maker', model: 'E-Tuk', loan: null, offer: null, handover: { date: '2026-12-01', plate: 'SECRET-PLATE' }, repayment: null, canCancel: false, sentAt: '', events: [] })

const text = (t) => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: t }] })
const use = (...calls) => ({ stop_reason: 'tool_use', content: [{ type: 'thinking', thinking: '', signature: 's' }, ...calls.map(([name, input], i) => ({ type: 'tool_use', id: `t${i}`, name, input }))] })
/** Answers from a list, and keeps what was sent. */
function fakeAI(...answers) {
  const sent = []
  return { sent, company: 'anthropic', create: async (body) => {
    sent.push(structuredClone(body))
    const a = answers.shift()
    if (a instanceof Error) throw a
    return typeof a === 'function' ? a() : a
  } }
}
const agentWith = (ai, view = viewWith(), now) => createAgent({ ai, load: async () => view, now })
const me = { id: 'driver-1' }
const say = (t) => ({ text: t, consent: 'anthropic' })
const pick = { plan: 'loan', model_id: 'm1', product_id: 'p1', term_months: 36 }

test('loan sums', () => {
  const o = loanOption(product, model, 36, record, 100)
  assert.equal(o.loan_usd, 4320)
  assert.equal(o.pay_first_usd, 480)
  assert.deepEqual(o.monthly_usd, { lowest: 133.39, highest: 137.37 }) // the usual annuity formula
  assert.deepEqual(o.daily_usd, { lowest: 4.45, highest: 4.58 })
  assert.equal(o.meets_bank_rules, true)
  assert.equal(o.has_enough_cash_first, false)
  const poor = loanOption(product, model, 24, { ...record, grabMonths: 2, rating: 4, avgMonthly: 200, avgDaily: 200 / 30 })
  assert.equal(poor.meets_bank_rules, false)
  assert.equal(poor.missing.length, 4)
  assert.equal(loanOption(product, model, 36, null).meets_bank_rules, null, 'not known before the check')
  assert.equal(compareOptions(viewWith(), record, 'tuk-tuk')[0].rent_to_buy.total_of_daily_payments_usd, 5580)
  assert.deepEqual(compareOptions(viewWith(), record, 'car'), [])
})

test('it looks things up, then answers with a button; nothing personal goes to the AI', async () => {
  const ai = fakeAI(use(['get_my_account', {}], ['compare_options', { cash_usd: 500 }]), use(['prepare_application', pick]), text('Here it is.'))
  const { turns } = await agentWith(ai, viewWith({ requests: [request('declined')] })).ask(me, say('Which loan?'))
  assert.equal(turns[0].reply, 'Here it is.')
  assert.deepEqual(turns[0].actions, [{ type: 'loan', productId: 'p1', modelId: 'm1', term: 36, partner: 'Bank', model: 'E-Tuk', dailyLow: 4.45, daily: 4.58 }])
  const results = ai.sent[1].messages.at(-1)
  assert.deepEqual(results.content.map((r) => r.tool_use_id), ['t0', 't1'], 'every result in one message')
  assert.equal(ai.sent[1].messages[1].content[0].type, 'thinking', 'thinking goes back unchanged')
  const all = JSON.stringify(ai.sent)
  for (const secret of ['SECRET', '85512345678', 'KH-123456', 'driver-1']) assert.ok(!all.includes(secret), secret)
})

test('no button for what the driver cannot have', () => {
  const refuse = (view, input, why) => {
    const actions = []
    assert.throws(() => runTool('prepare_application', input, view, actions), why)
    assert.equal(actions.length, 0)
  }
  refuse(viewWith({ profile: { record: null, status: 'pending' } }), pick, /not checked/)
  for (const stage of ['bank_review', 'maker_review', 'ordered', 'prep', 'ready']) refuse(viewWith({ requests: [request(stage)] }), pick, /open request/)
  refuse(viewWith({ profile: { record: { ...record, rating: 4 } } }), pick, /rating/)
  refuse(viewWith(), { ...pick, term_months: 7 }, /term_months/)
  refuse(viewWith(), { ...pick, product_id: 'x' }, /product_id/)
  refuse(viewWith(), { ...pick, model_id: 'x' }, /model_id/)
  refuse(viewWith(), { plan: 'steal', model_id: 'm1' }, /not offered/)
  assert.throws(() => runTool('open_page', { page: 'constructor' }, viewWith(), []), /page must be/)
  assert.throws(() => runTool('apply', {}, viewWith(), []), /No such tool/)
})

test('a wrong tool call goes back to the AI as an error', async () => {
  const ai = fakeAI(use(['prepare_application', { ...pick, term_months: 7 }]), text('Pick 24, 36 or 48 months.'))
  const { turns } = await agentWith(ai).ask(me, say('7 months'))
  assert.equal(ai.sent[1].messages.at(-1).content[0].is_error, true)
  assert.deepEqual(turns[0].actions, [])
})

test('the chat goes on, belongs to one driver, and can be deleted', async () => {
  const ai = fakeAI(text('One'), text('Two'))
  const agent = agentWith(ai)
  await agent.ask(me, say('a'))
  await agent.ask(me, say('b'))
  assert.deepEqual(ai.sent[1].messages.slice(0, 1), ai.sent[0].messages, 'earlier messages are never changed')
  assert.equal(ai.sent[1].messages.length, 3)
  assert.equal(agent.read(me).turns.length, 2)
  assert.deepEqual(agent.read({ id: 'driver-2' }).turns, [])
  agent.clear(me)
  assert.deepEqual(agent.read(me).turns, [])
})

test('after a failure the driver can ask again', async (t) => {
  t.mock.method(console, 'error', () => {})
  const ai = fakeAI(use(['get_my_account', {}]), new Error('down'), { stop_reason: 'refusal', content: [] }, { ...use(['open_page', { page: 'support' }]), stop_reason: 'max_tokens' }, text('Fine'))
  const agent = agentWith(ai)
  await assert.rejects(agent.ask(me, say('a')), { status: 503 })
  await assert.rejects(agent.ask(me, say('b')), /cannot help/)
  await assert.rejects(agent.ask(me, say('c')), { status: 503 })
  const { turns } = await agent.ask(me, say('d'))
  assert.equal(turns.length, 1)
  assert.deepEqual(ai.sent.at(-1).messages, [{ role: 'user', content: 'd' }], 'nothing left of the failed ones')
})

test('it stops when the AI never finishes', async (t) => {
  t.mock.method(console, 'error', () => {})
  const ai = fakeAI(...Array.from({ length: 20 }, () => use(['get_my_account', {}])))
  await assert.rejects(agentWith(ai).ask(me, say('a')), { status: 503 })
  assert.equal(ai.sent.length, 8)
})

test('limits, consent and no key', async () => {
  await assert.rejects(agentWith(null).ask(me, say('a')), { status: 503, code: 'assistant_off' })
  assert.equal(agentWith(null).read(me).company, null)
  let time = 0
  let release
  const slow = fakeAI(() => new Promise((r) => (release = () => r(text('ok')))), ...Array.from({ length: 50 }, () => text('ok')))
  const agent = agentWith(slow, viewWith(), () => time)
  await assert.rejects(agent.ask(me, { text: 'a' }), /agree/)
  await assert.rejects(agent.ask(me, { text: 'a', consent: 'google' }), /agree/, 'agreed to another company')
  await assert.rejects(agent.ask(me, say('  ')), /Write/)
  await assert.rejects(agent.ask(me, say('x'.repeat(1001))), /too long/)
  assert.equal(slow.sent.length, 0)
  const first = agent.ask(me, say('a'))
  await assert.rejects(agent.ask(me, say('b')), /Wait/)
  assert.throws(() => agent.clear(me), /Wait/)
  release()
  await first
  for (let i = 1; i < 30; i++) await agent.ask(me, say('q'))
  await assert.rejects(agent.ask(me, say('q')), /long/)
  agent.clear(me)
  for (let i = 30; i < 40; i++) await agent.ask(me, say('q'))
  await assert.rejects(agent.ask(me, say('q')), { status: 429 })
  time += 3_600_001
  assert.deepEqual(agent.read(me).turns, [], 'old chats are gone')
  await agent.ask(me, say('q'))
})

/** A stand-in for Google's server. */
function fakeGoogle(...answers) {
  const sent = []
  const fetch = async (url, { headers, body }) => {
    sent.push({ url, headers, body: JSON.parse(body) })
    const { status = 200, ...json } = answers.shift()
    return new Response(JSON.stringify(json), { status })
  }
  return { sent, ai: gemini({ key: 'KEY', fetch, wait: 0 }) }
}
const parts = (...p) => ({ candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: p } }] })
const hi = { text: 'a', consent: 'google' }

test('Gemini: tool calls, results and signatures', async () => {
  const first = [{ text: 'hidden', thought: true }, { functionCall: { id: 'g1', name: 'get_my_account', args: {} }, thoughtSignature: 'SIG' }, { functionCall: { name: 'prepare_application', args: { ...pick, term_months: 7 } } }]
  const { sent, ai } = fakeGoogle(parts(...first), parts({ text: 'Sua' }, { text: 'sdey', thoughtSignature: 'S2' }), parts({ text: 'More' }))
  const agent = agentWith(ai)
  assert.equal((await agent.ask(me, hi)).turns[0].reply, 'Suasdey', 'without the hidden thinking')
  await agent.ask(me, hi)
  assert.match(sent[0].url, /models\/gemini-3\.8-flash:generateContent$/)
  assert.equal(sent[0].headers['x-goog-api-key'], 'KEY')
  assert.ok(!sent[0].url.includes('KEY'))
  assert.equal(sent[0].body.tools[0].functionDeclarations.length, 4)
  const [question, call, results] = sent[1].body.contents
  assert.deepEqual(question, { role: 'user', parts: [{ text: 'a' }] })
  assert.deepEqual(call, { role: 'model', parts: first }, 'goes back unchanged')
  assert.equal(results.parts[0].functionResponse.id, 'g1')
  assert.equal(results.parts[0].functionResponse.response.result.account_check, 'checked')
  assert.deepEqual(results.parts[1].functionResponse, { name: 'prepare_application', response: { error: 'term_months must be one of 24, 36, 48.' } })
  assert.equal(sent[2].body.contents.length, 5, 'the chat goes on')
})

test('Gemini: limits, refusals and faults', async (t) => {
  t.mock.method(console, 'error', () => {})
  const fails = (answers, why) => assert.rejects(agentWith(fakeGoogle(...answers).ai).ask(me, hi), why)
  await fails([{ status: 429, error: { message: 'quota' } }], { status: 429 })
  await fails([{ promptFeedback: { blockReason: 'SAFETY' } }], /cannot help/)
  await fails([{ candidates: [{ finishReason: 'SAFETY' }] }], /cannot help/)
  await fails([{ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'half' }] } }] }], { status: 503 })
  await fails([{}], { status: 503 })
  await fails([{ status: 400, error: { message: 'bad key' } }], { status: 503 })
  const again = fakeGoogle({ status: 503 }, parts({ text: 'ok' }))
  assert.equal((await agentWith(again.ai).ask(me, hi)).turns.length, 1, 'tries once more')
})

test('which AI is used', () => {
  assert.equal(chooseAI({}), null)
  assert.equal(chooseAI({ GEMINI_API_KEY: 'a', ANTHROPIC_API_KEY: 'b' }).company, 'google')
  assert.equal(chooseAI({ ANTHROPIC_API_KEY: 'b' }).company, 'anthropic')
})
