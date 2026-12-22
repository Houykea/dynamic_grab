// What the driver earned with Grab, from the record Grab staff checked.
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { Asset, type AssetName } from '@/components/asset'
import { Banner, useBanners } from '@/components/banner'
import { BottomNav, Card, Empty, IconButton, LangToggle, Screen } from '@/components/page'
import { Text } from '@/components/text'
import { usd } from '@/data/loans'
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

export function Earnings() {
  const { look } = useDriver()
  const { record } = useView()
  const [banner] = useBanners()
  const [busy, setBusy] = useState(false)
  const refresh = async () => {
    if (busy) return
    setBusy(true)
    await look()
    setBusy(false)
  }
  return (
    <Screen
      title="Earnings"
      onBack={() => nav.tab('index')}
      right={
        <>
          <IconButton name="refresh" label="Refresh" onPress={refresh} />
          <LangToggle />
        </>
      }
      tabs={<BottomNav active="earnings" />}
    >
      {record ? <Record record={record} /> : <Empty pic="chart" text="Your earnings show here after Grab checks your account." />}
      {banner && <Banner b={banner} />}
    </Screen>
  )
}
