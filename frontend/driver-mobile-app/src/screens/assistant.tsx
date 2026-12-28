// The EV agent: looks things up for the driver, compares, and gets a request ready. It never sends one: the driver ticks the
// box and taps Send. With MOCK on, lib/mock-agent answers; else the AI agent on the server (backend/server/agent.mjs).
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions, type ScrollViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Enter } from '@/components/enter'
import { Icon } from '@/components/icon'
import { BigButton, Card, GREEN, IconButton, Problem, Screen } from '@/components/page'
import { Text } from '@/components/text'
import { usd2 } from '@/data/loans'
import { currentOf, inProgress } from '@/data/requests'
import { ASSISTANT_DEMO, MOCK } from '@/data/sample'
import { nav as go } from '@/demo/store'
import { DemoTag } from '@/demo/ui/tag'
import { ApiError, api, type AgentAction, type AgentCard, type AgentChat, type AgentPick, type AgentStep, type AgentTurn } from '@/lib/api'
import { useAgentNews } from '@/lib/agent-news'
import { answer } from '@/lib/mock-agent'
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

/** The made-up agent sends a card. The server's agent sends only buttons: its loans become the same cards here. */
function cardOf(x: AgentTurn): AgentCard | undefined {
  if (x.card) return x.card
  const picks = x.actions.flatMap((a): AgentPick[] => (a.type === 'loan' ? [{ plan: 'loan', productId: a.productId, modelId: a.modelId, term: a.term }] : []))
  if (!picks.length) return undefined
  return /^\s*apply/i.test(x.question) ? { kind: 'draft', pick: picks[0] } : { kind: 'options', picks }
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
  const { t, lang, setLang } = useT()
  const { height } = useWindowDimensions()
  const { top } = useSafeAreaInsets()
  const view = useView()
  const { profile, requests } = view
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
    // The demo chat answers on this phone: nothing to agree to and no server to ask
    if (ASSISTANT_DEMO) {
      setAgreed('demo')
      setChat({ company: 'google', turns: [] })
      return
    }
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

  /** Ready-made answers, worked out here from the driver's real loans and earnings. */
  const demoAnswer = async (text: string): Promise<AgentChat> => {
    await new Promise((done) => setTimeout(done, 450))
    const turns = chat?.turns ?? []
    return { company: 'google', turns: [...turns, { question: text, ...answer(text, lang, view, turns) }] }
  }
  const ask = async (text: string) => {
    if (!text.trim() || asking) return
    setProblem('')
    setDraft('')
    setAsking(text.trim())
    try {
      const next = ASSISTANT_DEMO ? await demoAnswer(text.trim()) : await api<AgentChat>('/agent', { text: text.trim(), consent: agreed, lang })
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
      setChat(ASSISTANT_DEMO ? { company: 'google', turns: [] } : await api<AgentChat>('/agent/clear', {}))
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
  if (!MOCK && !ASSISTANT_DEMO && chat?.company && agreed !== chat.company) {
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
  const open = !!request && (inProgress(request) || request.stage === 'active')
  const told = news.length > 0 && (
    <View className="gap-3">
      {news.map((n) => (
        <Bubble key={n.key} text={t(n.text, n.vars)} />
      ))}
      {news.some((n) => n.about) && <StatusCard />}
    </View>
  )
  const talk = () => go.push('support')
  // The small buttons above the box follow what the last answer showed
  const card = turns.length ? cardOf(turns[turns.length - 1]) : undefined
  const last = card?.kind === 'draft' ? card.pick : null
  const chips: [label: string, run: () => void][] =
    card?.kind === 'draft'
      ? [
          [t('Change the loan'), () => (last && last.plan === 'loan' ? nav.loan(last.productId, last.modelId, last.term) : go.push('tryev'))],
          [t('Talk to a person'), talk],
        ]
      : card?.kind === 'options'
        ? [
            [t('What do I need?'), () => ask(t('What papers do I need?'))],
            [t('Talk to a person'), talk],
          ]
        : [...(open ? ASK_OPEN : ASK_NEW).slice(0, 3).map((x): [string, () => void] => [t(x), () => ask(t(x))]), [t('Talk to a person'), talk]]
  const Chip = ({ label, run, wide }: { label: string; run: () => void; wide?: boolean }) => (
    <Pressable accessibilityRole="button" disabled={!!asking} onPress={run} className={wide ? 'flex-1 justify-center border border-line bg-white px-3 active:bg-surface' : 'justify-center border border-line bg-white px-4 active:bg-surface'} style={{ minHeight: 48, borderRadius: wide ? 14 : 24 }}>
      <Text weight="semibold" className="text-sm" numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  )
  return (
    // key: a new page after the loading one, or its scroll view never gets `list`
    <Screen
      key="chat"
      title="EV front desk"
      onBack={nav.back}
      scroller={list}
      hero={
        <View className="border-b border-line bg-white px-2 pb-2" style={{ paddingTop: top + 4 }}>
          <View className="min-h-14 flex-row items-center gap-1">
            <IconButton name="back" label="Back" onPress={nav.back} />
            <View className="flex-1">
              <Text weight="bold" className="text-lg" numberOfLines={1}>
                {t('EV front desk')}
              </Text>
              <Text className="text-xs text-muted" numberOfLines={1}>
                {t('AI assistant, here 24/7')}
              </Text>
            </View>
            {!fresh && (
              <Pressable accessibilityRole="button" disabled={!!asking} onPress={clear} className="min-h-11 justify-center px-2 active:opacity-60" style={{ opacity: asking ? 0.4 : 1 }}>
                <Text weight="semibold" className="text-sm text-primary">
                  {t('New chat')}
                </Text>
              </Pressable>
            )}
            {(MOCK || ASSISTANT_DEMO) && <DemoTag by={turns.at(-1)?.by} />}
            <View className="w-1" />
          </View>
        </View>
      }
      footer={
        <>
          {!fresh && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
              {chips.map(([label, run]) => (
                <Chip key={label} label={label} run={run} />
              ))}
            </ScrollView>
          )}
          <View className="flex-row items-end gap-2">
            <TextInput
              accessibilityLabel={t('Ask about loans or EVs')}
              className="flex-1 border border-line text-ink"
              style={[{ fontFamily: lang === 'km' ? 'KantumruyPro_400Regular' : 'Inter_400Regular', fontSize: 15, minHeight: 48, maxHeight: 120, minWidth: 0, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
              placeholder={t('Ask about loans or EVs')}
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
        <View style={{ minHeight: Math.max(460, height - 260), justifyContent: 'space-between', gap: 20 }}>
          <View className="flex-1 items-start justify-center gap-4">
            <Enter>
              <View className="items-center justify-center rounded-full bg-primary" style={{ width: 56, height: 56 }}>
                <Icon name="bell" size={28} color="#FFC72C" />
              </View>
            </Enter>
            <Enter delay={90}>
              <Text weight="bold" style={{ fontSize: 28, lineHeight: 38 }}>
                {t('Hi {name}, how can I help you today?', { name: profile.name.split(/\s+/)[0] })}
              </Text>
            </Enter>
            <Enter delay={180}>
              <Pressable accessibilityRole="button" onPress={() => setLang(lang === 'km' ? 'en' : 'km')} className="min-h-11 justify-center rounded-full border border-line bg-white px-4 active:bg-surface">
                <Text weight="semibold" className="text-sm">
                  {lang === 'km' ? 'Speak English' : 'និយាយភាសាខ្មែរ'}
                </Text>
              </Pressable>
            </Enter>
          </View>
          <Enter delay={260} style={{ gap: 8 }}>
            <View className="flex-row gap-2">
              <Pressable accessibilityRole="button" onPress={() => ask(t('Apply for me'))} className="flex-1 justify-between active:opacity-90" style={{ minHeight: 128, borderRadius: 20, backgroundColor: GREEN, padding: 14 }}>
                <Icon name="list" size={24} color="#fff" />
                <View>
                  <Text weight="bold" className="text-base" style={{ color: '#fff' }}>
                    {t('Apply for a loan')}
                  </Text>
                  <Text className="text-sm" style={{ color: 'rgba(255,255,255,0.85)' }}>
                    {t('I fill in the form')}
                  </Text>
                </View>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => ask(t('Which loan can I afford?'))} className="flex-1 justify-between active:opacity-90" style={{ minHeight: 128, borderRadius: 20, backgroundColor: '#DCEFE2', padding: 14 }}>
                <Icon name="chart" size={24} color={GREEN} />
                <View>
                  <Text weight="bold" className="text-base" style={{ color: GREEN }}>
                    {t('Explore loans')}
                  </Text>
                  <Text className="text-sm text-muted">{t('See what I can afford')}</Text>
                </View>
              </Pressable>
            </View>
            <View className="flex-row gap-2">
              <Chip wide label={t(open ? 'How is my application?' : 'What papers do I need?')} run={() => ask(t(open ? 'Where is my request?' : 'What papers do I need?'))} />
              <Chip wide label={t(open ? 'Track my loan' : 'Talk to a person')} run={open ? () => nav.ev(wayOf(request!.plan)) : talk} />
            </View>
          </Enter>
        </View>
      )}
      {turns.map((x, i) => (
        <Enter
          key={i}
          style={{ gap: 12 }}
        >
          <View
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
            <Enter delay={150}>
              <Bubble text={x.reply} />
            </Enter>
            <TurnCard turn={{ ...x, card: cardOf(x) }} busy={!!asking} onAsk={ask} />
            {x.actions.map((a, n) => (x.card || a.type !== 'loan' || !cardOf(x) ? <Action key={n} a={a} /> : null))}
          </View>
        </Enter>
      ))}
      {!fresh && told}
      {!!asking && (
        <Enter>
          <View accessibilityLiveRegion="polite" className="gap-3">
            <Bubble mine text={asking} />
            <Steps steps={steps} />
            <View accessibilityRole="progressbar" className="flex-row items-center gap-2">
              <ActivityIndicator size="small" color={GREEN} />
              <Text weight="semibold" className="text-sm text-muted">
                Working on it…
              </Text>
            </View>
          </View>
        </Enter>
      )}
      {!!problem && <Problem text={problem} />}
    </Screen>
  )
}