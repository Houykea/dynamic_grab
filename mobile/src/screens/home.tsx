// Home: the map, and a sheet over it with shortcuts, the driver's request and what they can get.
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet'
import * as Location from 'expo-location'
import { StatusBar } from 'expo-status-bar'
import { useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Carousel, useBanners } from '@/components/banner'
import { Icon } from '@/components/icon'
import { LiveMap } from '@/components/map'
import { BigButton, BottomNav, Card, Empty, GREEN, Group, LangToggle, Row, Tiles } from '@/components/page'
import { Text } from '@/components/text'
import type { LatLngTuple } from '@/data/geo'
import { usd, usd2 } from '@/data/loans'
import { useT } from '@/lib/i18n'
import { nav } from '@/lib/nav'
import { useDriver, useView } from '@/lib/store'
import { newsOf } from '@/screens/inbox'
import { PLAN_TITLE, SAY, currentOf } from '@/screens/loans'

const PHNOM_PENH: LatLngTuple = [11.5564, 104.9282]
const FLOATING = { boxShadow: '0 3px 10px rgba(0, 0, 0, 0.18)' }

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text weight="bold" className="text-lg">
        {title}
      </Text>
      {children}
    </View>
  )
}

/** Opens the Inbox. The red dot means there is something new. */
function InboxBell() {
  const { t } = useT()
  const { hasNews } = useDriver()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('Inbox')} onPress={nav.inbox} className="h-12 w-12 items-center justify-center rounded-full border border-line bg-white">
      <Icon name="bell" size={24} color={GREEN} />
      {hasNews && <View className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-danger" />}
    </Pressable>
  )
}

export function Home() {
  const { top } = useSafeAreaInsets()
  const { t } = useT()
  const [me, setMe] = useState<LatLngTuple | null>(null)
  const [recenter, setRecenter] = useState(0)
  const [noPlace, setNoPlace] = useState(false)

  // Asked for only when the driver taps the button. The place stays on this phone.
  const findMe = async () => {
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync()
      if (!granted) throw new Error('no')
      const { coords } = await Location.getCurrentPositionAsync({})
      setMe([coords.latitude, coords.longitude])
      setNoPlace(false)
      setRecenter((n) => n + 1)
    } catch {
      setNoPlace(true)
    }
  }

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />
      <View className="flex-1 overflow-hidden">
        <LiveMap start={PHNOM_PENH} me={me} recenter={recenter} />
        <View pointerEvents="box-none" className="absolute left-3 right-3 gap-2" style={{ top: top + 8 }}>
          <View pointerEvents="box-none" className="flex-row items-center justify-between">
            <LangToggle />
            <InboxBell />
          </View>
          <View pointerEvents="box-none" className="items-end">
            <Pressable accessibilityRole="button" onPress={findMe} className="min-h-[72px] w-24 items-center justify-center rounded-3xl border border-line bg-white p-1.5 active:opacity-80" style={FLOATING}>
              <Icon name="pin" size={28} color={GREEN} />
              <Text weight="semibold" numberOfLines={1} adjustsFontSizeToFit className="text-center text-xs">
                Re-center
              </Text>
            </Pressable>
          </View>
          {noPlace && (
            <View accessibilityRole="alert" className="rounded-2xl border border-line bg-white px-4 py-2" style={FLOATING}>
              <Text className="text-sm">{t('Turn on location to see where you are.')}</Text>
            </View>
          )}
        </View>
        <BottomSheet snapPoints={['12%', '55%', '80%']} index={1} enableDynamicSizing={false}>
          <BottomSheetScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
            <SheetContent />
          </BottomSheetScrollView>
        </BottomSheet>
      </View>
      <BottomNav active="index" />
    </View>
  )
}

function SheetContent() {
  const { t, date } = useT()
  const { hasNews } = useDriver()
  const view = useView()
  const { requests, record, profile } = view
  const banners = useBanners()
  const mine = currentOf(requests)
  const behind = mine?.repayment?.behind ?? 0
  const latest = newsOf(view).at(0)
  return (
    <>
      {/* Grab needs something from the driver: they must see it without opening the loan tab */}
      {profile.status === 'sent_back' && (
        <Group>
          <Row icon="user" title="Check your details" sub={t('Grab sent this back to you')} onPress={() => nav.tab('smartloan')} />
        </Group>
      )}
      {mine && record && (
        <Group>
          <Row
            icon="bank"
            title={`${t(PLAN_TITLE[mine.plan])} · ${mine.partner}`}
            sub={behind > 0 ? t('{amt} to pay now', { amt: usd2(behind) }) : t(SAY[mine.stage], { p: mine.partner, maker: mine.maker })}
            onPress={() => nav.tab('smartloan')}
          />
        </Group>
      )}
      <Tiles
        items={[
          { asset: 'money', label: 'EV loan', onPress: () => nav.smartloan('bank') },
          { asset: 'tuktuk', label: 'Rent an EV', onPress: () => nav.smartloan('maker') },
          { asset: 'chart', label: 'Earnings', onPress: () => nav.tab('earnings') },
          { asset: 'chat', label: 'Messages', badge: hasNews ? 'New' : undefined, onPress: nav.inbox },
        ]}
      />
      {banners.length > 0 && (
        <Section title="Switch to EV">
          <Carousel items={banners} />
        </Section>
      )}
      <Section title="Your earnings">
        {record ? (
          <Card className="gap-1">
            <Text className="text-muted">Average a day</Text>
            <Text weight="bold" className="text-3xl">
              {usd(record.avgDaily)}
            </Text>
            <Text className="mb-2 text-sm text-muted">{`${t('Average a month')}: ${usd(record.avgMonthly)}`}</Text>
            <BigButton outline label="View details" onPress={() => nav.tab('earnings')} />
          </Card>
        ) : (
          <Empty pic="chart" text="Your earnings show here after Grab checks your account." />
        )}
      </Section>
      {latest && (
        <Section title="News">
          <Group>
            <Row icon="bell" title={t(latest.text, latest.vars)} sub={date(latest.at)} onPress={nav.inbox} />
          </Group>
        </Section>
      )}
    </>
  )
}
