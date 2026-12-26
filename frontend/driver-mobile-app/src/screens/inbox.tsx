// The Inbox: everything Grab, the bank and the EV maker did, newest first. Below it, made-up messages with the Demo tag.
import { router, type Href } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { Icon, type IconName } from '@/components/icon'
import { BottomNav, Group, IconButton, Row, Screen } from '@/components/page'
import { Text } from '@/components/text'
import { UC_PRICE, networkOf, rate } from '@/demo/data/chargeData'
import { riel } from '@/demo/data/types'
import { nav as go, useDemo } from '@/demo/store'
import { Empty, Segmented } from '@/demo/ui/bits'
import { DemoTag } from '@/demo/ui/tag'
import type { DriverView, GrabRecord, Status } from '@/lib/api'
import { useT } from '@/lib/i18n'
import { nav, wayOf, type Way } from '@/lib/nav'
import { OWN, useDriver, useView } from '@/lib/store'
import { PLAN_TITLE } from '@/screens/loans'

const WHAT: Record<Status, string> = {
  sent_to_bank: 'You sent your request to {p}.',
  sent_to_maker: 'You sent your request to {p}.',
  bank_review: '{p} started checking it.',
  approved: '{p} approved it.',
  ordered: '{maker} is getting your EV.',
  preparing: '{maker} is preparing your EV.',
  ready: 'Your EV is ready. Pick it up at {maker}.',
  handed_over: 'You picked up your EV.',
  rejected: '{p} said no.',
  cancelled: 'The request was cancelled.',
}

export type News = { key: string; /** The driver did this themself */ own?: boolean; at: string; icon: IconName; text: string; vars: Record<string, string>; about?: [plan: string, partner: string]; way?: Way; more?: [text: string, vars: Record<string, string>] }

export function newsOf({ requests, record }: Pick<DriverView, 'requests'> & { record: GrabRecord | null }): News[] {
  const all: News[] = requests.flatMap((r) =>
    r.events.map((e) => {
      const reason = r.loan?.reason ?? r.offer?.reason
      return {
        key: r.id + e.at + e.status,
        own: OWN.includes(e.status),
        at: e.at,
        icon: 'bank' as const,
        text: WHAT[e.status],
        vars: { p: r.partner, maker: r.maker },
        way: wayOf(r.plan),
        about: [PLAN_TITLE[r.plan], r.partner] as [string, string],
        more: e.status === 'rejected' && reason ? ['Reason: {r}', { r: reason }] : e.status === 'handed_over' && r.handover?.plate ? ['Plate number {n}', { n: r.handover.plate }] : undefined,
      }
    }),
  )
  if (record) all.push({ key: 'checked', at: record.checkedAt, icon: 'user', text: 'Grab checked your trips and earnings.', vars: {} })
  // Two steps can have the same time; the later one in the list is the newer one
  return all.map((n, i) => ({ n, i })).sort((a, b) => Date.parse(b.n.at) - Date.parse(a.n.at) || b.i - a.i).map(({ n }) => n)
}

type Message = { icon: IconName; title: string; sub: string; date: string; promo?: boolean; open?: () => void }

const MESSAGES: Message[] = [
  { icon: 'wallet', title: 'Credit Topup Successful', sub: 'You have successfully topped up your Credit Wallet.', date: '05 May' },
  { icon: 'wallet', title: 'Credit Topup Successful', sub: 'You have successfully topped up your Credit Wallet.', date: '05 May' },
  { icon: 'shield', title: 'Safety reminder', sub: 'Rainy season: slow down and check your brakes.', date: '03 May' },
  { icon: 'wallet', title: 'Credit Topup Successful', sub: 'You have successfully topped up your Credit Wallet.', date: '03 May' },
  { icon: 'wallet', title: 'Credit Topup Successful', sub: 'You have successfully topped up your Credit Wallet.', date: '02 May' },
]

/** Messages about the made-up side: charging, warranty and the wallet. */
function useDemoMessages(): Message[] {
  const { t } = useT()
  const { ev, charge, chargingIncluded, grabPrice, discount } = useDemo()
  const last = charge.sessions[0]
  const about: Message[] = []
  if (ev && last && last.saved > 0)
    about.push({ icon: 'bolt', title: `${t('You saved')} ${riel(last.saved)} ${t('on charging')}`, sub: `${t(last.place)} · ${last.kwh.toFixed(1)} ${t('kWh at the Grab price')}`, date: 'Now', open: () => go.push('charging') })
  if (ev && !chargingIncluded)
    about.push({
      icon: 'link',
      title: charge.linked ? t('{net} linked ✓', { net: networkOf(charge.network).name }) : t('Link Charge+: pay {p}% less', { p: discount }),
      sub: charge.linked ? t('Grab price {a}/kWh is on.', { a: rate(grabPrice) }) : t('Grab price {a}/kWh instead of {b}.', { a: rate(grabPrice), b: rate(UC_PRICE) }),
      date: 'Today',
      open: () => go.push('charging'),
    })
  if (ev) about.push({ icon: 'shield', title: 'Welcome to Grab EV', sub: 'Warranty and 24/7 help are on.', date: 'Today', open: () => go.push('evwelcome') })
  if (!ev) about.push({ icon: 'car', title: '📌 Switch your LPG tuk-tuk to an EV', sub: 'Rent one or get a loan from a partner. See who offers it.', date: 'Pinned', promo: true, open: () => go.push('tryev') })
  return [...about, ...MESSAGES.map((m) => ({ ...m, open: () => router.push({ pathname: '/message', params: { title: m.title, body: m.sub, date: m.date } } as unknown as Href) }))]
}

export function Inbox() {
  const { t, date } = useT()
  const { sawNews } = useDriver()
  const view = useView()
  const [tab, setTab] = useState('All')
  const [query, setQuery] = useState('')
  useEffect(sawNews, [sawNews])
  const has = (...texts: string[]) => texts.join(' ').toLowerCase().includes(query.trim().toLowerCase())
  const when = (at: string) => date(at, new Date(at).toDateString() === new Date().toDateString() ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' })
  const news = newsOf(view)
    .map((n) => ({ ...n, title: t(n.text, n.vars), sub: [n.about && `${t(n.about[0])} · ${n.about[1]}`, n.more && t(n.more[0], n.more[1])].filter(Boolean).join('\n') }))
    .filter((n) => tab !== 'Promos' && has(n.title, n.sub))
  const demo = useDemoMessages().filter((m) => (tab === 'All' || (tab === 'Promos') === !!m.promo) && has(t(m.title), t(m.sub)))
  return (
    <Screen
      title="Inbox"
      onBack={nav.back}
      tabs={<BottomNav active="inbox" />}
      right={
        <>
          <Pressable accessibilityRole="button" onPress={() => go.push('chats')} className="ml-2 min-h-10 flex-row items-center gap-1 rounded-full bg-surface px-3">
            <Icon name="chat" size={20} />
            <Text className="text-sm">Chats</Text>
            <Text weight="bold" className="text-sm text-danger">
              2
            </Text>
          </Pressable>
          <IconButton name="sparkle" label="Assistant" onPress={() => go.push('assistant')} />
        </>
      }
    >
      <TextInput accessibilityLabel={t('Search')} className="min-h-12 rounded-2xl bg-surface px-4 text-lg text-ink" placeholder={t('Search')} placeholderTextColor="#9AA1AA" value={query} onChangeText={setQuery} />
      <Segmented items={['All', 'Promos', 'Updates']} value={tab} onChange={setTab} />
      {news.length > 0 && (
        <Group>
          {news.map((n) => (
            <Row key={n.key} icon={n.icon} title={n.title} sub={n.sub} right={<Text className="text-xs text-muted">{when(n.at)}</Text>} onPress={() => (n.way ? nav.ev(n.way) : nav.tab('earnings'))} />
          ))}
        </Group>
      )}
      {demo.length > 0 && (
        <View className="gap-2">
          <View className="flex-row">
            <DemoTag />
          </View>
          <Group>
            {demo.map((m, i) => (
              <Row key={i} icon={m.icon} title={m.title} sub={m.sub} right={<Text className="text-xs text-muted">{m.date}</Text>} onPress={m.open} />
            ))}
          </Group>
        </View>
      )}
      {!news.length && !demo.length && <Empty text="No messages yet." />}
    </Screen>
  )
}
