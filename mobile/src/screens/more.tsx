import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, Switch, TextInput, View } from 'react-native'
import { Screen } from '@/components/screen'
import { Bullets, Pill, Segmented } from '@/components/ui/bits'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Group, Row } from '@/components/ui/row'
import { Text } from '@/components/ui/text'
import { riel } from '@/data/types'
import { useT } from '@/lib/i18n'
import { nav, useDriver } from '@/lib/store'
import { cn } from '@/lib/utils'
import { useDemoCall } from './ev'

/* ---------- Help centre ---------- */
const FAQ: [question: string, answer: string][] = [
  ['How do I get paid?', 'Digital trips go to your Cash Wallet. Open Wallet, then Cash out.'],
  ['Why am I not getting jobs?', 'Check that you are online and wait in a busy area.'],
  ['How do I switch to an EV?', 'Open Try out EV on Home and pick a plan.'],
  ['My EV broke down. What now?', 'Open Get help. Call the hotline or ask for a tow.'],
  ['How do I change the language?', 'Tap the language button at the top of any screen.'],
]

export function Support() {
  const { ev } = useDriver()
  const call = useDemoCall()
  const [open, setOpen] = useState<string | null>(null)
  return (
    <Screen title="Help centre" back>
      <Button icon="phone" label="Call support" onPress={call} />
      {ev && <Button variant="outline" icon="wrench" label="Broken down? Get help" onPress={() => nav.push('help')} />}
      <Button variant="soft" icon="sparkle" label="Ask the assistant" onPress={() => nav.push('assistant')} />
      <Text weight="bold">Common questions</Text>
      <Group>
        {FAQ.map(([q, a]) => (
          <View key={q}>
            <Row title={q} onPress={() => setOpen(open === q ? null : q)} />
            {open === q && <Text className="pb-3 text-muted">{a}</Text>}
          </View>
        ))}
      </Group>
    </Screen>
  )
}

/* ---------- Assistant: prepared answers only, no AI service is connected ---------- */
export function Assistant() {
  const { t } = useT()
  const { kept, trips, wallets } = useDriver()
  const [asked, setAsked] = useState<string[]>([])
  const answers: Record<string, string> = {
    'How much did I earn today?': `${riel(kept)} · ${trips.length} ${t('trips')}`,
    'What is in my wallet?': `${t('Cash Wallet')} ${riel(wallets.cash)} · ${t('Credit Wallet')} ${riel(wallets.credit)}`,
    'How can I earn more?': t('Work 4–7 PM, book guaranteed hours and finish bonus targets.'),
    'How do I switch to an EV?': t('Open Try out EV on Home and pick a plan.'),
  }
  return (
    <Screen title="Assistant" back>
      <Card className="bg-primary-soft">
        <Text>Tap a question. These are prepared answers.</Text>
      </Card>
      {asked.map((q, i) => (
        <View key={i} className="gap-2">
          <View className="self-end rounded-2xl bg-primary px-4 py-2">
            <Text className="text-white">{q}</Text>
          </View>
          <View className="max-w-[85%] self-start rounded-2xl bg-surface px-4 py-2">
            <Text>{answers[q]}</Text>
          </View>
        </View>
      ))}
      {Object.keys(answers).map((q) => (
        <Button key={q} variant="outline" label={q} onPress={() => setAsked((a) => [...a, q])} />
      ))}
    </Screen>
  )
}

/* ---------- Settings ---------- */
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View className="min-h-14 flex-row items-center gap-3">
      <Text weight="semibold" className="flex-1">
        {label}
      </Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: '#008F45' }} />
    </View>
  )
}

export function Settings() {
  const { lang, setLang } = useT()
  const { ev, auto, setAuto, online, setOnline, switchMode, resetDemo } = useDriver()
  return (
    <Screen title="Settings" back>
      <Text weight="bold">Language</Text>
      <Segmented items={['ខ្មែរ', 'English']} value={lang === 'km' ? 'ខ្មែរ' : 'English'} onChange={(v) => setLang(v === 'English' ? 'en' : 'km')} />
      <Text weight="bold">Jobs</Text>
      <Group>
        <Toggle label="Online" value={online} onChange={setOnline} />
        <Toggle label="Accept jobs automatically" value={auto} onChange={setAuto} />
      </Group>
      <Text weight="bold">Demo</Text>
      <Button variant="outline" label={ev ? 'View as petrol driver' : 'View as EV driver'} onPress={() => switchMode(ev ? 'petrol' : 'ev')} />
      <Button variant="outline" label="Reset demo data" onPress={resetDemo} />
      <Text className="text-center text-xs text-muted">Prototype with sample data. Nothing is sent.</Text>
    </Screen>
  )
}

/* ---------- Short reading pages ---------- */
export type ArticleId = 'tips' | 'benefits' | 'academy' | 'earn' | 'quality'

type Article = { title: string; intro: string; points: string[]; action?: [label: string, go: () => void] }

const ARTICLES: Record<ArticleId, Article> = {
  tips: { title: 'Tips', intro: 'Small habits that help your rating.', points: ['Greet the passenger by name.', 'Confirm the drop-off before you start.', 'Keep your seats clean and dry.'] },
  benefits: { title: 'Benefits', intro: 'What active drivers can use.', points: ['Weekly bonus targets', 'Guaranteed hourly bookings', 'Referral reward for each friend'], action: ['See incentives', () => nav.reset('incentives')] },
  academy: { title: 'Driver Academy', intro: 'Short lessons to grow your skills.', points: ['Safety in the rainy season', 'Saving energy when you drive', 'Handling cash and digital payments'] },
  earn: { title: 'Ways to earn more', intro: 'Go where and when passengers need rides.', points: ['Work 4–7 PM near busy areas.', 'Book guaranteed hours.', 'Finish your weekly bonus target.'], action: ['Book guaranteed hours', () => nav.reset('bookings')] },
  quality: { title: 'Your driving quality', intro: 'Three numbers show how you serve passengers.', points: ['Acceptance: jobs you accept', 'Completion: accepted jobs you finish', 'Cancellation: jobs you cancel'] },
}

export function ArticleScreen() {
  const { id } = useLocalSearchParams<{ id: ArticleId }>()
  const a = ARTICLES[id ?? 'tips']
  return (
    <Screen title={a.title} back footer={a.action ? <Button label={a.action[0]} onPress={a.action[1]} /> : undefined}>
      <Text className="text-lg">{a.intro}</Text>
      <Card>
        <Bullets items={a.points} />
      </Card>
      <Text className="text-xs text-muted">Sample content for the prototype.</Text>
    </Screen>
  )
}

/* ---------- One inbox message ---------- */
export function MessageScreen() {
  const { title, body, date } = useLocalSearchParams<{ title: string; body: string; date: string }>()
  return (
    <Screen title="Message" back>
      <Card className="gap-2">
        <Text weight="bold" className="text-lg">
          {title ?? ''}
        </Text>
        <Text className="text-xs text-muted">{date ?? ''}</Text>
        <Text>{body ?? ''}</Text>
      </Card>
    </Screen>
  )
}

/* ---------- Passenger chats ---------- */
const CHATS: Record<string, string[]> = {
  Sophea: ['I am waiting near the main gate.', 'I am wearing a blue shirt.'],
  Vibol: ['Can you wait two minutes?'],
}
const QUICK = ['I am on my way.', 'I have arrived.', 'Please wait a moment.']

export function Chats() {
  const { sent } = useDriver()
  return (
    <Screen title="Chats" back>
      <Group>
        {Object.entries(CHATS).map(([name, theirs]) => (
          <Row
            key={name}
            icon="chat"
            title={name}
            sub={sent[name]?.at(-1) ?? theirs.at(-1)}
            right={sent[name] ? undefined : <Pill label="New" tone="amber" />}
            onPress={() => router.push({ pathname: '/chat', params: { name } })}
          />
        ))}
      </Group>
      <Text className="text-center text-xs text-muted">Sample chats. Messages stay on this phone.</Text>
    </Screen>
  )
}

export function Chat() {
  const { t } = useT()
  const { name = 'Sophea' } = useLocalSearchParams<{ name: string }>()
  const { sent, sendChat } = useDriver()
  const [draft, setDraft] = useState('')
  const send = (text: string) => {
    if (!text.trim()) return
    sendChat(name, text.trim())
    setDraft('')
  }
  const bubble = (text: string, mine: boolean, key: string) => (
    <View key={key} className={cn('max-w-[85%] rounded-2xl px-4 py-2', mine ? 'self-end bg-primary' : 'self-start bg-surface')}>
      <Text className={mine ? 'text-white' : ''}>{text}</Text>
    </View>
  )
  return (
    <Screen
      title={name}
      back
      footer={
        <>
          <View className="flex-row flex-wrap gap-2">
            {QUICK.map((q) => (
              <Pressable key={q} onPress={() => send(t(q))} className="min-h-10 justify-center rounded-full border border-primary px-3">
                <Text className="text-sm text-primary">{q}</Text>
              </Pressable>
            ))}
          </View>
          <View className="flex-row gap-2">
            <TextInput className="min-h-12 flex-1 rounded-2xl border border-line px-4 text-base text-ink" placeholder={t('Type a message')} value={draft} onChangeText={setDraft} onSubmitEditing={() => send(draft)} />
            <Button label="Send" disabled={!draft.trim()} onPress={() => send(draft)} />
          </View>
        </>
      }
    >
      {(CHATS[name] ?? []).map((m, i) => bubble(m, false, `t${i}`))}
      {(sent[name] ?? []).map((m, i) => bubble(m, true, `m${i}`))}
    </Screen>
  )
}

/* ---------- Top up credit with another method (demo, no payment is made) ---------- */
const METHODS = ['Bank card', 'Mobile banking app', 'Cash at an agent']

export function TopUpOther() {
  const { t } = useT()
  const { wallets, topUpOther } = useDriver()
  const [method, setMethod] = useState('')
  const [amt, setAmt] = useState(0)
  const [done, setDone] = useState(false)
  return (
    <Screen title="Other top-up methods" back>
      {done ? (
        <Card className="gap-2 bg-primary-soft">
          <Text weight="bold">Top up successful</Text>
          <Text className="text-muted">{`${t('Credit balance')} ${riel(wallets.credit)}`}</Text>
          <Button label="Done" onPress={nav.pop} />
        </Card>
      ) : (
        <>
          <Text weight="bold">Choose a method</Text>
          {METHODS.map((m) => (
            <Pressable
              key={m}
              accessibilityRole="radio"
              accessibilityState={{ checked: method === m }}
              onPress={() => setMethod(m)}
              className={cn('min-h-14 justify-center rounded-2xl border px-4', method === m ? 'border-primary bg-primary-soft' : 'border-line')}
            >
              <Text weight={method === m ? 'semibold' : 'regular'}>{m}</Text>
            </Pressable>
          ))}
          <Text weight="bold">Amount (៛)</Text>
          <View className="flex-row gap-2">
            {[10000, 20000, 50000].map((v) => (
              <Button key={v} variant={amt === v ? 'primary' : 'outline'} className="flex-1 px-2" label={riel(v)} onPress={() => setAmt(v)} />
            ))}
          </View>
          <Button
            label="Top up"
            disabled={!method || !amt}
            onPress={() => {
              topUpOther(amt)
              setDone(true)
            }}
          />
          <Text className="text-center text-xs text-muted">Demo only. No money is taken.</Text>
        </>
      )}
    </Screen>
  )
}
