// Two parts: today (made up, with the Demo tag) and what the driver really earned, from the record Grab staff checked.
import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { Asset, type AssetName } from '@/components/asset'
import { Card, Empty, Group, IconButton, Row, Screen } from '@/components/page'
import { Text } from '@/components/text'
import { usd } from '@/data/loans'
import { PictureBanner } from '@/demo/components/banner'
import { HelpAi, MoneyNav } from '@/demo/components/screen'
import { riel, type Route } from '@/demo/data/types'
import { nav as go, useDemo } from '@/demo/store'
import { DemoTag } from '@/demo/ui/tag'
import type { GrabRecord } from '@/lib/api'
import { useT } from '@/lib/i18n'
import { nav } from '@/lib/nav'
import { useDriver, useView } from '@/lib/store'

function Stat({ art, label, value }: { art: AssetName; label: string; value: string }) {
  return (
    <Card className="w-56 gap-1 bg-surface">
      <Asset name={art} size={40} />
      <Text className="text-sm text-muted">{label}</Text>
      <Text weight="bold" className="text-3xl">
        {value}
      </Text>
    </Card>
  )
}

function Record({ record }: { record: GrabRecord }) {
  const { t, date } = useT()
  const most = Math.max(...record.monthly.map((m) => m.earnings_usd))
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }} style={{ flexGrow: 0 }}>
        <Stat art="money" label="Average a month" value={usd(record.avgMonthly)} />
        <Stat art="chart" label="Average a day" value={usd(record.avgDaily)} />
      </ScrollView>
      <Card className="gap-3">
        <Text weight="bold" className="text-lg">
          Each month
        </Text>
        {[...record.monthly].sort((a, b) => b.month.localeCompare(a.month)).map((m) => (
          <View key={m.month} className="gap-1">
            <View className="flex-row justify-between gap-3">
              <Text className="flex-1 text-muted">{date(m.month + '-01', { month: 'long', year: 'numeric' })}</Text>
              <Text weight="semibold">{usd(m.earnings_usd)}</Text>
            </View>
            <View className="h-3 overflow-hidden rounded-full bg-line">
              <View className="h-3 rounded-full bg-primary" style={{ width: `${(100 * m.earnings_usd) / most}%` }} />
            </View>
          </View>
        ))}
      </Card>
      <Text className="px-1 text-sm text-muted">{t('Grab checked this on {date}. Others see it only if you say yes.', { date: date(record.checkedAt) })}</Text>
    </>
  )
}

/** Today's numbers. Grab has no live feed of trips here yet. */
function DemoStat({ art, label, value, to }: { art: AssetName; label: string; value: string; to: Route }) {
  return (
    <Card className="w-64 gap-1 bg-surface">
      <View className="flex-row items-start justify-between">
        <Asset name={art} size={40} />
        <View>
          <DemoTag />
        </View>
      </View>
      <Text className="text-sm text-muted">{label}</Text>
      <Text weight="bold" className="text-3xl">
        {value}
      </Text>
      <Pressable accessibilityRole="button" className="min-h-10 justify-center" onPress={() => go.push(to)}>
        <Text weight="semibold" className="text-primary">
          View details
        </Text>
      </Pressable>
    </Card>
  )
}

export function Earnings() {
  const { t } = useT()
  const { look } = useDriver()
  const { record } = useView()
  const { ev, kept, trips, settings } = useDemo()
  const [busy, setBusy] = useState(false)
  const [updated, setUpdated] = useState('')
  const refresh = async () => {
    if (busy) return
    setBusy(true)
    await look()
    setBusy(false)
    setUpdated(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))
  }
  return (
    <Screen
      title="Earnings"
      onBack={() => nav.tab('index')}
      right={
        <>
          <IconButton name="refresh" label="Refresh" onPress={refresh} />
          <HelpAi />
        </>
      }
      tabs={<MoneyNav active="earnings" />}
    >
      {updated ? <Text className="text-center text-sm text-primary">{`✓ ${t('Updated')} ${updated}`}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }} style={{ flexGrow: 0 }}>
        <DemoStat art="money" label="Today's earnings" value={riel(kept)} to="history" />
        <DemoStat art="gift" label="Incentive earnings" value={riel(ev && trips.length >= settings.dailyGoal ? settings.dailyReward : 0)} to="incentives" />
      </ScrollView>
      <Group>
        <Row icon="history" title="Completed jobs" sub={t('{n} jobs', { n: trips.length })} right={<DemoTag />} onPress={() => go.push('history')} />
      </Group>
      <Text weight="bold" className="text-lg">
        Your Grab record
      </Text>
      {record ? <Record record={record} /> : <Empty pic="chart" text="Your earnings show here after Grab checks your account." />}
      {!ev && (
        <>
          <Text className="text-muted">EV drivers spend less per trip on energy.</Text>
          <PictureBanner name="charging" />
        </>
      )}
    </Screen>
  )
}
