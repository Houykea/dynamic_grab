import { View } from 'react-native'
import { BigButton, BottomNav, GREEN, GlassPage, RED } from '@/components/page'
import { Glass } from '@/components/glass'
import { Logo } from '@/components/logo'
import { Text } from '@/components/text'
import type { Request, Status } from '@/lib/api'
import { useT } from '@/lib/i18n'
import { nav } from '@/lib/nav'
import { useView } from '@/lib/store'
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

/** Every request and everything that happened to it, newest first. */
export function Updates() {
  const { requests } = useView()
  return (
    <GlassPage title="Updates" tabs={<BottomNav active="updates" />}>
      {requests.length ? (
        requests.map((r) => <History key={r.id} r={r} />)
      ) : (
        <Glass style={{ padding: 18, gap: 12 }}>
          <Text weight="bold" className="text-lg">
            Nothing yet
          </Text>
          <Text className="text-muted">Your news shows here after you send a request.</Text>
          <BigButton label="See loans and rentals" onPress={() => nav.tab('index')} />
        </Glass>
      )}
    </GlassPage>
  )
}

function History({ r }: { r: Request }) {
  const { t, date } = useT()
  const reason = r.loan?.reason ?? r.offer?.reason
  return (
    <Glass style={{ padding: 16, gap: 14 }}>
      <View className="flex-row items-center gap-3">
        <Logo id={r.bankId ?? r.makerId} name={r.partner} size={44} />
        <View className="flex-1">
          <Text weight="bold" className="text-lg">
            {PLAN_TITLE[r.plan]}
          </Text>
          <Text className="text-sm text-muted">{`${r.partner} · ${r.model}`}</Text>
        </View>
      </View>
      <View>
        {[...r.events].reverse().map((e, i, all) => {
          const color = e.status === 'rejected' ? RED : i === 0 && e.status !== 'cancelled' ? GREEN : '#C5CBD1'
          return (
            <View key={e.at + e.status} className="flex-row gap-3">
              <View className="items-center">
                <View style={{ width: 12, height: 12, borderRadius: 6, marginTop: 6, backgroundColor: color }} />
                {i < all.length - 1 && <View className="w-0.5 flex-1 bg-line" />}
              </View>
              <View className="flex-1 pb-4">
                <Text weight={i === 0 ? 'bold' : 'regular'}>{t(WHAT[e.status], { p: r.partner, maker: r.maker })}</Text>
                {e.status === 'rejected' && reason && <Text className="text-sm">{t('Reason: {r}', { r: reason })}</Text>}
                {e.status === 'handed_over' && r.handover?.plate && <Text className="text-sm">{t('Plate number {n}', { n: r.handover.plate })}</Text>}
                <Text className="text-xs text-muted">{date(e.at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
              </View>
            </View>
          )
        })}
      </View>
    </Glass>
  )
}
