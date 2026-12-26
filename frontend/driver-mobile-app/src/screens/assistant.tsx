// The assistant: an AI agent on the server (backend/server/agent.mjs) that looks things up for the driver and gets a
// request ready. It never sends one: its buttons open the page where the driver agrees and sends it.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native'
import { BigButton, Card, Confirm, GREEN, Problem, Screen } from '@/components/page'
import { Text } from '@/components/text'
import { usd2 } from '@/data/loans'
import { nav as go } from '@/demo/store'
import { ApiError, api, type AgentAction, type AgentChat } from '@/lib/api'
import { useT } from '@/lib/i18n'
import { nav } from '@/lib/nav'
import { useView } from '@/lib/store'
import { cn } from '@/lib/utils'

const QUESTIONS = ['Should I rent or take a loan?', 'I have $500. What can I get?', 'What is happening with my request?', 'What papers do I need?']

const SENT_TO = {
  google: 'To answer, it sends your questions, your Grab earnings and your EV requests to Google. Google may use them to improve its products. Your name, phone number and Grab ID are not added.',
  anthropic: 'To answer, it sends your questions, your Grab earnings and your EV requests to an AI company, Anthropic. Your name, phone number and Grab ID are not added.',
}

const PAGES: Record<Extract<AgentAction, { type: 'page' }>['page'], [label: string, open: () => void]> = {
  my_request: ['See loans and my request', () => nav.tab('smartloan')],
  earnings: ['See my earnings', () => nav.tab('earnings')],
  charging: ['See charging places', () => go.push('charging')],
  breakdown: ['Broken down? Get help', () => go.push('help')],
  support: ['Help centre', () => go.push('support')],
}

function Action({ a }: { a: AgentAction }) {
  const { t } = useT()
  if (a.type === 'page') return <BigButton outline label={PAGES[a.page][0]} onPress={PAGES[a.page][1]} />
  const day = a.dailyLow === a.daily ? usd2(a.daily) : `${usd2(a.dailyLow)}–${usd2(a.daily)}`
  return (
    <Card className="gap-3">
      <View>
        <Text weight="bold">{a.type === 'loan' ? t('Loan from {p}', { p: a.partner }) : t(a.plan === 'rent' ? 'Rent from {p}' : 'Rent to buy from {p}', { p: a.partner })}</Text>
        <Text className="text-muted">{a.model}</Text>
        <Text weight="bold" className="text-xl text-primary">
          {t('{amt} a day', { amt: day })}
        </Text>
      </View>
      <BigButton label="Check it and apply" onPress={() => (a.type === 'loan' ? nav.loan(a.productId, a.modelId, a.term) : nav.makerOffer(a.offerId, a.plan))} />
      <Text className="text-center text-sm text-muted">Nothing is sent until you agree on the next page.</Text>
    </Card>
  )
}

function Bubble({ text, mine }: { text: string; mine?: boolean }) {
  return (
    <View className={cn('max-w-[88%] rounded-2xl px-4 py-3', mine ? 'self-end bg-primary' : 'self-start bg-surface')}>
      <Text className={mine ? 'text-white' : ''}>{text}</Text>
    </View>
  )
}

export function Assistant() {
  const { t } = useT()
  const { profile } = useView()
  const key = `assistant-ok-${profile.phone}`
  /** The company the driver agreed to. undefined: not known yet */
  const [agreed, setAgreed] = useState<string | null | undefined>(undefined)
  const [chat, setChat] = useState<AgentChat | null>(null)
  const [asking, setAsking] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [problem, setProblem] = useState('')

  const reason = (e: unknown) => setProblem(e instanceof ApiError ? e.message : 'Something went wrong. Try again.')
  useEffect(() => {
    AsyncStorage.getItem(key).then(setAgreed)
    api<AgentChat>('/agent').then(setChat, reason)
  }, [key])

  const ask = async (text: string) => {
    if (!text.trim() || asking) return
    setProblem('')
    setDraft('')
    setAsking(text.trim())
    try {
      setChat(await api<AgentChat>('/agent', { text, consent: agreed }))
    } catch (e) {
      reason(e)
      setDraft(text) // to try again without typing it all
    }
    setAsking(null)
  }
  const clear = async () => {
    setProblem('')
    try {
      setChat(await api<AgentChat>('/agent/clear', {}))
    } catch (e) {
      reason(e)
    }
  }

  if (agreed === undefined || (!chat && !problem))
    return (
      <Screen title="Assistant" onBack={nav.back}>
        <ActivityIndicator color={GREEN} />
      </Screen>
    )

  if (chat && !chat.company)
    return (
      <Screen title="Assistant" onBack={nav.back}>
        <Text>The assistant is not switched on yet. Call support instead.</Text>
        <BigButton label="Help centre" onPress={() => go.push('support')} />
      </Screen>
    )

  if (chat?.company && agreed !== chat.company) {
    const company = chat.company
    return (
      <Screen
        title="Assistant"
        onBack={nav.back}
        footer={
          <BigButton
            label="I agree, start"
            onPress={() => {
              AsyncStorage.setItem(key, company)
              setAgreed(company)
            }}
          />
        }
      >
        <Text weight="bold" className="text-xl">
          Ask about EVs, loans and your request
        </Text>
        <Text>This is an AI, not a person. It can make mistakes, so check the page before you apply.</Text>
        <Text>{SENT_TO[company]}</Text>
        <Text>It cannot send or cancel a request. Only you can.</Text>
        <Text weight="semibold">Do not use it while you drive.</Text>
      </Screen>
    )
  }

  const turns = chat?.turns ?? []
  return (
    <Screen
      title="Assistant"
      onBack={nav.back}
      toEnd={turns.length > 0 || !!asking}
      footer={
        <View className="flex-row items-end gap-2">
          <TextInput
            accessibilityLabel={t('Write your question')}
            className="max-h-32 min-h-14 flex-1 rounded-2xl border border-line px-4 py-3 text-base text-ink"
            placeholder={t('Write your question')}
            placeholderTextColor="#9AA1AA"
            maxLength={1000}
            multiline
            value={draft}
            onChangeText={setDraft}
          />
          <Pressable accessibilityRole="button" disabled={!draft.trim() || !!asking} onPress={() => ask(draft)} className="min-h-14 justify-center rounded-full bg-primary px-5 active:opacity-80" style={{ opacity: !draft.trim() || asking ? 0.4 : 1 }}>
            <Text weight="bold" className="text-white">
              Send
            </Text>
          </Pressable>
        </View>
      }
    >
      {!turns.length && !asking && (
        <>
          <Text weight="bold" className="text-xl">
            Ask about EVs, loans and your request
          </Text>
          {QUESTIONS.map((x) => (
            <BigButton key={x} outline label={x} onPress={() => ask(t(x))} />
          ))}
        </>
      )}
      {turns.map((x, i) => (
        <View key={i} className="gap-3">
          <Bubble mine text={x.question} />
          <Bubble text={x.reply} />
          {x.actions.map((a, n) => (
            <Action key={n} a={a} />
          ))}
        </View>
      ))}
      {!!asking && (
        <View className="gap-3">
          <Bubble mine text={asking} />
          <View accessibilityRole="progressbar" className="flex-row items-center gap-2 self-start rounded-2xl bg-surface px-4 py-3">
            <ActivityIndicator color={GREEN} />
            <Text className="text-muted">Looking it up…</Text>
          </View>
        </View>
      )}
      {!!problem && <Problem text={problem} />}
      {turns.length > 0 && !asking && <Confirm label="Start a new chat" question="Delete this chat?" yes="Yes, delete" onYes={clear} />}
    </Screen>
  )
}
