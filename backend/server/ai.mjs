// The AI behind the assistant: Google Gemini or Anthropic Claude, whichever has a key (Gemini if both have one).
//
// Both are used the same way: create({ system, tools, messages }) with messages in Claude's form, and an answer
// { stop_reason: 'end_turn' | 'tool_use' | 'refusal' | another reason, content: [text and tool_use blocks] }.
// What the AI answered goes back to it unchanged on the next call, with its hidden thinking.
import { createRequire } from 'node:module'
import { Problem } from './db.mjs'

const TIMEOUT = 60_000

function claude() {
  const { default: Anthropic } = createRequire(new URL('../api/package.json', import.meta.url))('@anthropic-ai/sdk')
  const client = new Anthropic({ timeout: TIMEOUT, maxRetries: 1 })
  return {
    company: 'anthropic',
    create: ({ system, tools, messages }) =>
      client.beta.messages.create({
        model: 'claude-opus-5-6',
        max_tokens: 16000,
        output_config: { effort: 'medium' },
        cache_control: { type: 'ephemeral' },
        // If the safety check stops a harmless question by mistake, another model answers it
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system,
        tools,
        messages,
      }),
  }
}

/* ---------------- Gemini ---------------- */
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models/'
const BLOCKED = ['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII', 'RECITATION']

/** Our messages in Gemini's form. An answer of Gemini is kept whole in its `gemini` block, with the thought signatures. */
export function toGemini(messages) {
  const calls = new Map() // our tool_use id -> Gemini's functionCall
  return messages.map(({ role, content }) => {
    if (role === 'assistant') {
      for (const b of content) if (b.type === 'tool_use') calls.set(b.id, b.call)
      return content.find((b) => b.type === 'gemini').content
    }
    if (typeof content === 'string') return { role: 'user', parts: [{ text: content }] }
    return {
      role: 'user',
      parts: content.map((r) => {
        const { id, name } = calls.get(r.tool_use_id)
        return { functionResponse: { ...(id && { id }), name, response: r.is_error ? { error: r.content } : { result: JSON.parse(r.content) } } }
      }),
    }
  })
}

/** Gemini's answer in our form. */
export function fromGemini(answer) {
  const c = answer.candidates?.[0]
  if (answer.promptFeedback?.blockReason || BLOCKED.includes(c?.finishReason)) return { stop_reason: 'refusal', content: [] }
  const parts = c?.content?.parts ?? []
  if (c?.finishReason !== 'STOP') return { stop_reason: c?.finishReason ?? 'no answer', content: [] }
  const blocks = parts.flatMap((p, i) => {
    if (p.functionCall) return [{ type: 'tool_use', id: `call-${i}-${crypto.randomUUID()}`, name: p.functionCall.name, input: p.functionCall.args ?? {}, call: p.functionCall }]
    return p.text && !p.thought ? [{ type: 'text', text: p.text }] : []
  })
  return { stop_reason: blocks.some((b) => b.type === 'tool_use') ? 'tool_use' : 'end_turn', content: [{ type: 'gemini', content: { role: 'model', parts } }, ...blocks] }
}

export function gemini({ key, model = 'gemini-3.8-flash', fetch = globalThis.fetch, wait = 1000 }) {
  const send = (body) =>
    fetch(`${GEMINI}${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body,
      signal: AbortSignal.timeout(TIMEOUT),
    })
  return {
    company: 'google',
    async create({ system, tools, messages }) {
      const body = JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: toGemini(messages),
        tools: [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: t.input_schema })) }],
        generationConfig: { maxOutputTokens: 16000, thinkingConfig: { thinkingLevel: 'MEDIUM' } },
        store: false, // no copy in the project's logs
      })
      let r = await send(body)
      if (r.status >= 500) {
        await new Promise((ok) => setTimeout(ok, wait))
        r = await send(body)
      }
      const answer = await r.json().catch(() => null)
      if (r.status === 429) {
        console.error('Assistant: Gemini limit:', answer?.error?.message)
        throw new Problem('The assistant has answered enough for now. Try again later.', { status: 429 })
      }
      if (!r.ok || !answer) throw new Error(`Gemini ${r.status}: ${answer?.error?.message ?? 'no answer'}`)
      return fromGemini(answer)
    },
  }
}

/** The AI to use, or null without a key: the rest of the site works without one. */
export function chooseAI({ GEMINI_API_KEY, GEMINI_MODEL, ANTHROPIC_API_KEY } = process.env) {
  if (GEMINI_API_KEY) return gemini({ key: GEMINI_API_KEY, model: GEMINI_MODEL || undefined })
  return ANTHROPIC_API_KEY ? claude() : null
}
