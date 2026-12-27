// The EV agent: looks things up for the driver, compares, and gets a request ready. It never sends one: the driver ticks the
// box and taps Send. With MOCK on, lib/mock-agent answers; else the AI agent on the server (backend/server/agent.mjs).
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Platform, Pressable, ScrollView, TextInput, View, type ScrollViewInstance } from 'react-native'
import { Icon } from '@/components/icon'
import { BigButton, Card, GREEN, Problem, Screen } from '@/components/page'
import { Text } from '@/components/text'
import { usd2 } from '@/data/loans'
import { currentOf, inProgress } from '@/data/requests'
import { MOCK } from '@/data/sample'
import { nav as go } from '@/demo/store'
import { DemoTag } from '@/demo/ui/tag'
import { ApiError, api, type AgentAction, type AgentChat, type AgentStep } from '@/lib/api'
import { useAgentNews } from '@/lib/agent-news'
import { useT } from '@/lib/i18n'
import { nav, wayOf } from '@/lib/nav'
import { useView } from '@/lib/store'
import { Bubble, StatusCard, Steps, TurnCard } from '@/screens/agent-cards'
import type { News } from '@/screens/inbox'

/** What to ask with one tap, before and after there is a request. */
const ASK_NEW = ['Find the best loan for me', 'I can only pay $4 a day', 'Apply for me', 'Is rent to buy better?', 'How much fuel money do I save?', 'I need a day off tomorrow']
const ASK_OPEN = ['Where is my request?', 'What papers do I need?', 'How much fuel money do I save?', 'I need a day off tomorrow']

const SENT_TO = {
  google: 'To answer, it sends your questions, your Grab earnings and your EV requests to Google. Google may use them to improve its products. Your name, phone number and Grab ID are not added.',
  anthropic: 'To answer, it sends your questions, your Grab earnings and your EV requests to an AI company, Anthropic. Your name, phone number and Grab ID are not added.',
}

const PAGES: Record<Extract<AgentAction, { type: 'page' }>['page'], [label: string, open: () => void]> = {
  my_request: ['See loans and my request', () => go.push('tryev')],
  earnings: ['See my earnings', () => nav.tab('earnings')],
  charging: ['See charging places', () => go.push('charging')],
  breakdown: ['Broken down? Get help', () => go.push('help')],
  support: ['Help centre', () => go.push('support')],
}

function Action({ a }: { a: AgentAction }) {
  const { t } = useT()
  const request = currentOf(useView().requests)
  // The tab their request is on
  if (a.type === 'page') return <BigButton outline label={PAGES[a.page][0]} onPress={a.page === 'my_request' && request ? () => nav.ev(wayOf(request.plan)) : PAGES[a.page][1]} />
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

export function Assistant() {
  const { t, lang } = useT()
  const { profile, requests } = useView()
  const key = `assistant-ok-${profile.phone}`
  /** The company the driver agreed to. undefined: not known yet */
  const [agreed, setAgreed] = useState<string | null | undefined>(undefined)
  const [chat, setChat] = useState<AgentChat | null>(null)
  const [asking, setAsking] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  /** The steps of the answer that is coming, one after another */
  const [steps, setSteps] = useState<AgentStep[]>([])
  const list = useRef<ScrollViewInstance>(null)
  /** The newest answer has to be scrolled to once it has its place */
  const toAnswer = useRef(true)
  const [problem, setProblem] = useState('')

  const reason = (e: unknown) => setProblem(e instanceof ApiError ? e.message : 'Something went wrong. Try again.')
  useEffect(() => {
    AsyncStorage.getItem(key).then(setAgreed)
    api<AgentChat>('/agent').then(setChat, reason)
  }, [key])

  // A question shows at the bottom. Its answer then opens at the top, with the question above it: see onLayout below
  useEffect(() => {
    if (!asking) return
    toAnswer.current = true
    const id = setTimeout(() => list.current?.scrollToEnd({ animated: true }), 80)
    return () => clearTimeout(id)
  }, [asking])

  // What the agent has to tell shows here once, and then counts as seen
  const { unread, markSeen } = useAgentNews()
  const [news, setNews] = useState<News[]>([])
  useEffect(() => {
    if (!unread.length) return
    setNews((n) => [...n, ...[...unread].reverse()])
    markSeen()
  }, [unread, markSeen])

  const ask = async (text: string) => {
    if (!text.trim() || asking) return
    setProblem('')
    setDraft('')
    setAsking(text.trim())
    try {
      const next = await api<AgentChat>('/agent', { text: text.trim(), consent: agreed, lang })
      for (const step of next.turns.at(-1)?.steps ?? []) {
        setSteps((s) => [...s, step])
        await new Promise((done) => setTimeout(done, 380))
      }
      setChat(next)
    } catch (e) {
      reason(e)
      setDraft(text) // to try again without typing it all
    }
    setAsking(null)
    setSteps([])
  }
  const clear = async () => {
    setProblem('')
    setNews([])
    try {
      setChat(await api<AgentChat>('/agent/clear', {}))
    } catch (e) {
      reason(e)
    }
  }

  if (agreed === undefined || (!chat && !problem))
    return (
      <Screen title="EV agent" onBack={nav.back}>
        <ActivityIndicator color={GREEN} />
      </Screen>
    )

  if (chat && !chat.company)
    return (
      <Screen title="EV agent" onBack={nav.back}>
        <Text>The assistant is not switched on yet. Call support instead.</Text>
        <BigButton label="Help centre" onPress={() => go.push('support')} />
      </Screen>
    )

  // With made-up answers nothing goes to an AI company, so there is nothing to agree to
  if (!MOCK && chat?.company && agreed !== chat.company) {
    const company = chat.company
    return (
      <Screen
        title="EV agent"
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
  const fresh = !turns.length && !asking
  const request = currentOf(requests)
  const told = news.length > 0 && (
    <View className="gap-3">
      {news.map((n) => (
        <Bubble key={n.key} text={t(n.text, n.vars)} />
      ))}
      {news.some((n) => n.about) && <StatusCard />}
    </View>
  )
  const prompts = request && (inProgress(request) || request.stage === 'active') ? ASK_OPEN : ASK_NEW
  return (
    // key: a new page after the loading one, or its scroll view never gets `list`
    <Screen
      key="chat"
      title="EV agent"
      onBack={nav.back}
      scroller={list}
      right={
        <>
          {!fresh && (
            <Pressable accessibilityRole="button" disabled={!!asking} onPress={clear} className="min-h-11 justify-center px-2 active:opacity-60" style={{ opacity: asking ? 0.4 : 1 }}>
              <Text weight="semibold" className="text-primary" style={{ fontSize: 14, lineHeight: 20 }}>
                New chat
              </Text>
            </Pressable>
          )}
          {MOCK && <DemoTag by={turns.at(-1)?.by} />}
        </>
      }
      footer={
        <>
          {!fresh && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
              {prompts.map((x) => (
                <Pressable key={x} accessibilityRole="button" disabled={!!asking} onPress={() => ask(t(x))} className="justify-center rounded-full border border-line bg-white px-3.5 active:bg-surface" style={{ minHeight: 40 }}>
                  <Text weight="semibold" style={{ fontSize: 13, lineHeight: 19 }}>
                    {x}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          <View className="flex-row items-end gap-2">
            <TextInput
              accessibilityLabel={t('Tell the agent what you need')}
              className="flex-1 border border-line text-ink"
              style={[{ fontFamily: lang === 'km' ? 'KantumruyPro_400Regular' : 'Inter_400Regular', fontSize: 15, minHeight: 48, maxHeight: 120, minWidth: 0, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
              placeholder={t('Tell the agent what you need')}
              placeholderTextColor="#7A867F"
              maxLength={1000}
              returnKeyType="send"
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={() => ask(draft)}
            />
            <Pressable accessibilityRole="button" accessibilityLabel={t('Send')} disabled={!draft.trim() || !!asking} onPress={() => ask(draft)} className="items-center justify-center bg-primary active:opacity-80" style={{ width: 48, height: 48, borderRadius: 24, opacity: !draft.trim() || asking ? 0.4 : 1 }}>
              <Icon name="send" size={22} color="#fff" />
            </Pressable>
          </View>
        </>
      }
    >
      {fresh && told}
      {fresh && (
        <>
          <View className="flex-row items-center gap-3">
            <View className="items-center justify-center bg-primary" style={{ width: 44, height: 44, borderRadius: 14 }}>
              <Icon name="sparkle" size={24} color="#fff" />
            </View>
            <Text weight="semibold" className="flex-1 text-primary" style={{ fontSize: 14, lineHeight: 21 }}>
              Does the steps. You approve.
            </Text>
          </View>
          <View className="gap-1">
            <Text weight="bold" style={{ fontSize: 22, lineHeight: 32 }}>
              {t('Hi {name}. What do you need?', { name: profile.name.split(/\s+/)[0] })}
            </Text>
            <Text className="text-muted" style={{ fontSize: 14, lineHeight: 22 }}>
              I can find a loan, prepare your request and follow it. Nothing is sent until you tap Send.
            </Text>
          </View>
          <View className="gap-2.5">
            {prompts.map((x) => (
              <Pressable key={x} accessibilityRole="button" onPress={() => ask(t(x))} className="flex-row items-center gap-2 border border-line bg-white px-4 active:bg-surface" style={{ minHeight: 52, borderRadius: 14 }}>
                <Text weight="semibold" className="flex-1" style={{ fontSize: 15, lineHeight: 22 }}>
                  {x}
                </Text>
                <Icon name="chevron" size={20} color={GREEN} />
              </Pressable>
            ))}
          </View>
        </>
      )}
      {turns.map((x, i) => (
        <View
          key={i}
          className="gap-3"
          onLayout={(e) => {
            if (i !== turns.length - 1 || !toAnswer.current) return
            toAnswer.current = false
            const y = Math.max(0, e.nativeEvent.layout.y - 12)
            // One moment later, when the page is as long as its new content
            setTimeout(() => list.current?.scrollTo({ y, animated: false }), 50)
          }}
        >
          <Bubble mine text={x.question} />
          {!!x.steps?.length && <Steps steps={x.steps} />}
          <Bubble text={x.reply} />
          <TurnCard turn={x} busy={!!asking} onAsk={ask} />
          {x.actions.map((a, n) => (
            <Action key={n} a={a} />
          ))}
        </View>
      ))}
      {!fresh && told}
      {!!asking && (
        <View accessibilityLiveRegion="polite" className="gap-3">
          <Bubble mine text={asking} />
          <Steps steps={steps} />
          <View accessibilityRole="progressbar" className="flex-row items-center gap-2">
            <ActivityIndicator size="small" color={GREEN} />
            <Text weight="semibold" className="text-muted" style={{ fontSize: 13, lineHeight: 20 }}>
              Working on it…
            </Text>
          </View>
        </View>
      )}
      {!!problem && <Problem text={problem} />}
    </Screen>
  )
}
