// The agent of dev/agent.mjs, with a stand-in for Google's server: no key or internet needed.
import { expect, test } from 'vitest'
import { ask, findSettings } from './agent.mjs'

const facts = { account: { checked_by_grab: true, has_open_request: false, requests: [] }, choices: [{ id: 'c1', from: 'Bank' }, { id: 'c2', from: 'Other' }], refused: [] }
const settings = { key: 'KEY', model: 'gemini-x' }
const parts = (...p) => ({ candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: p } }] })
const call = (name, args) => ({ functionCall: { name, args }, thoughtSignature: 'S' })
function google(...answers) {
  const sent = []
  const fetch = async (url, { headers, body }) => {
    sent.push({ url, headers, body: JSON.parse(body) })
    const { status = 200, ...json } = answers.shift()
    return new Response(JSON.stringify(json), { status })
  }
  return { sent, fetch }
}

test('looks up, shows cards, and gives the steps it took', async () => {
  const g = google(parts(call('get_my_account'), call('get_choices')), parts(call('show_choices', { ids: ['c2', 'c1'] })), parts({ text: 'x', thought: true }, { text: 'Other is best.' }))
  const r = await ask({ text: 'best?', lang: 'en', facts }, settings, g.fetch)
  expect(r).toEqual({ reply: 'Other is best.', steps: ['earnings', 'offers', 'compare'], card: { kind: 'options', ids: ['c2', 'c1'] }, pages: [] })
  expect(g.sent[0].url).not.toContain('KEY')
  expect(g.sent[1].body.contents[1].parts[0].thoughtSignature).toBe('S')
})

test('wrong ids and a second request go back as errors, and nothing is shown', async () => {
  const g = google(parts(call('prepare_request', { id: 'c9' })), parts({ text: 'Sorry.' }))
  expect((await ask({ text: 'apply', facts }, settings, g.fetch)).card).toBe(null)
  expect(g.sent[1].body.contents.at(-1).parts[0].functionResponse.response.error).toMatch(/No such id/)
  const busy = google(parts(call('prepare_request', { id: 'c1' })), parts({ text: 'You have one.' }))
  expect((await ask({ text: 'apply', facts: { ...facts, account: { ...facts.account, has_open_request: true } } }, settings, busy.fetch)).card).toBe(null)
})

test('limits and refusals say what to do', async () => {
  await expect(ask({ text: 'a', facts }, settings, google({ status: 429 }).fetch)).rejects.toMatchObject({ status: 429 })
  await expect(ask({ text: 'a', facts }, settings, google({ candidates: [{ finishReason: 'SAFETY' }] }).fetch)).rejects.toMatchObject({ status: 422 })
  await expect(ask({ text: ' ', facts }, settings, google().fetch)).rejects.toMatchObject({ status: 400 })
})

test('no key: the agent is off', () => {
  expect(findSettings({}, new URL('./none.env', import.meta.url)).key).toBe('')
  expect(findSettings({ GEMINI_API_KEY: 'a' }, new URL('./none.env', import.meta.url)).key).toBe('a')
})
