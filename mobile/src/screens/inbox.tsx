// The Inbox: everything Grab, the bank and the EV maker did, newest first.
import { useEffect } from 'react'
import type { IconName } from '@/components/icon'
import { Empty, Group, LangToggle, Row, Screen } from '@/components/page'
import { Text } from '@/components/text'
import type { DriverView, GrabRecord, Status } from '@/lib/api'
import { useT } from '@/lib/i18n'
import { nav } from '@/lib/nav'
import { useDriver, useView } from '@/lib/store'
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

type News = { key: string; at: string; icon: IconName; text: string; vars: Record<string, string>; about?: [plan: string, partner: string]; more?: [text: string, vars: Record<string, string>] }

export function newsOf({ requests, record }: Pick<DriverView, 'requests'> & { record: GrabRecord | null }): News[] {
  const all: News[] = requests.flatMap((r) =>
    r.events.map((e) => {
      const reason = r.loan?.reason ?? r.offer?.reason
      return {
        key: r.id + e.at + e.status,
        at: e.at,
        icon: 'bank' as const,
        text: WHAT[e.status],
        vars: { p: r.partner, maker: r.maker },
        about: [PLAN_TITLE[r.plan], r.partner] as [string, string],
        more: e.status === 'rejected' && reason ? ['Reason: {r}', { r: reason }] : e.status === 'handed_over' && r.handover?.plate ? ['Plate number {n}', { n: r.handover.plate }] : undefined,
      }
    }),
  )
  if (record) all.push({ key: 'checked', at: record.checkedAt, icon: 'user', text: 'Grab checked your trips and earnings.', vars: {} })
  // Two steps can have the same time; the later one in the list is the newer one
  return all.map((n, i) => ({ n, i })).sort((a, b) => Date.parse(b.n.at) - Date.parse(a.n.at) || b.i - a.i).map(({ n }) => n)
}

export function Inbox() {
  const { t, date } = useT()
  const { sawNews } = useDriver()
  const view = useView()
  useEffect(sawNews, [sawNews])
  const news = newsOf(view)
  const when = (at: string) => date(at, new Date(at).toDateString() === new Date().toDateString() ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' })
  return (
    <Screen title="Inbox" onBack={nav.back} right={<LangToggle />}>
      {news.length ? (
        <Group>
          {news.map((n) => (
            <Row
              key={n.key}
              icon={n.icon}
              title={t(n.text, n.vars)}
              sub={[n.about && `${t(n.about[0])} · ${n.about[1]}`, n.more && t(n.more[0], n.more[1])].filter(Boolean).join('\n')}
              right={<Text className="text-xs text-muted">{when(n.at)}</Text>}
              onPress={() => nav.tab(n.about ? 'smartloan' : 'earnings')}
            />
          ))}
        </Group>
      ) : (
        <Empty pic="chat" text="No messages yet." />
      )}
    </Screen>
  )
}
