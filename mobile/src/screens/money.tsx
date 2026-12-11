import { useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { Banner, BannerImg } from '@/components/banner'
import { EVCompare } from '@/components/compare'
import { DailyReward } from '@/components/daily-reward'
import { Icon, type IconName } from '@/components/icon'
import { BottomNav, HelpAi, Screen } from '@/components/screen'
import { DateStrip, Empty, IconButton, Pill, Progress, Segmented } from '@/components/ui/bits'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Group, Row } from '@/components/ui/row'
import { Text } from '@/components/ui/text'
import { Asset, type AssetName } from '@/components/asset'
import { networkOf, rate } from '@/data/chargeData'
import { EV_EXTRA_PER_TRIP } from '@/data/ev'
import { MIN_WALLET } from '@/data/plans'
import { offerById } from '@/data/offerData'
import { nowTime } from '@/data/rides'
import { riel, type Route } from '@/data/types'
import { useT } from '@/lib/i18n'
import { nav, useDriver } from '@/lib/store'

function Stat({ art, label, value, to }: { art: AssetName; label: string; value: string; to: Route }) {
  return (
    <Card className="w-64 gap-1 bg-surface">
      <Asset name={art} size={40} />
      <Text className="text-sm text-muted">{label}</Text>
      <Text weight="bold" className="text-3xl">
        {value}
      </Text>
      <Pressable className="min-h-10 justify-center" onPress={() => nav.push(to)}>
        <Text weight="semibold" className="text-primary">
          View details
        </Text>
      </Pressable>
    </Card>
  )
}

export function Earnings() {
  const { ev, kept, trips, settings } = useDriver()
  const { t } = useT()
  const [updated, setUpdated] = useState('')
  return (
    <Screen
      title="Earnings"
      back={() => nav.reset('home')}
      right={
        <>
          <IconButton name="refresh" label="Refresh" onPress={() => setUpdated(nowTime())} />
          <HelpAi />
        </>
      }
      tabs={<BottomNav kind="money" active="earnings" />}
    >
      {updated ? <Text className="text-center text-sm text-primary">{`✓ ${t('Updated')} ${updated}`}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }} style={{ flexGrow: 0 }}>
        <Stat art="money" label="Today's earnings" value={riel(kept)} to="history" />
        <Stat art="gift" label="Incentive earnings" value={riel(ev && trips.length >= settings.dailyGoal ? settings.dailyReward : 0)} to="incentives" />
      </ScrollView>
      <Group>
        <Row title="Completed jobs" sub={t('{n} jobs', { n: trips.length })} onPress={() => nav.push('history')} />
      </Group>
      {!ev && (
        <>
          <Text className="text-muted">EV drivers spend less per trip on energy.</Text>
          <Banner offer={offerById('charge')} onOpen={nav.offer} />
        </>
      )}
    </Screen>
  )
}

const WEEK = [
  { d: 'Wed', n: 3 },
  { d: 'Thu', n: 4 },
  { d: 'Fri', n: 5 },
  { d: 'Sat', n: 6 },
  { d: 'Sun', n: 7 },
  { d: 'Today', n: 8 },
]

export function History() {
  const { t } = useT()
  const { ev, kept, trips } = useDriver()
  const [tab, setTab] = useState('Daily')
  const [day, setDay] = useState(8)
  const shown = tab === 'Weekly' || day === 8
  return (
    <Screen title="History" back right={<HelpAi />}>
      <Segmented items={['Daily', 'Weekly']} value={tab} onChange={setTab} />
      {tab === 'Daily' && <DateStrip days={WEEK} selected={day} onSelect={setDay} />}
      <Card className="gap-3">
        <View>
          <Text className="text-sm text-muted">Total earnings</Text>
          <Text weight="bold" className="text-3xl">
            {riel(shown ? kept : 0)}
          </Text>
        </View>
        {!ev && shown && (
          <>
            <EVCompare kept={kept} trips={trips.length} title={tab === 'Weekly' ? 'With an EV this week' : 'With an EV today'} />
            <Button variant="soft" icon="bolt" label="Try out EV" onPress={() => nav.push('tryev')} />
          </>
        )}
      </Card>
      {shown ? (
        <>
          <Text weight="bold">{`${t('Today ·')} ${trips.length} ${t('completed')}`}</Text>
          <Group>
            {trips.map((trip, i) => (
              <View key={i} className="flex-row gap-3 py-3">
                <View className="flex-1 gap-1">
                  <Text className="text-xs text-muted">{trip.time}</Text>
                  <Text weight="semibold">{trip.place}</Text>
                  <View className="flex-row gap-1">
                    {trip.tags.map((tag) => (
                      <Pill key={tag} label={tag} tone={tag === 'Promo' ? 'amber' : 'grey'} />
                    ))}
                  </View>
                </View>
                <View className="items-end">
                  <Text weight="bold">{riel(trip.amt)}</Text>
                  {!ev && <Text className="text-xs text-primary">{`+${riel(EV_EXTRA_PER_TRIP)} ${t('EV')}`}</Text>}
                </View>
              </View>
            ))}
          </Group>
        </>
      ) : (
        <Empty text="No jobs on this day." />
      )}
    </Screen>
  )
}

const EV_BONUS_TARGET = 30

function EVBonus({ done }: { done: number }) {
  const { t } = useT()
  const n = Math.min(done, EV_BONUS_TARGET)
  return (
    <Card className="gap-2">
      <View className="flex-row justify-between">
        <Text weight="semibold">This week · ends Sunday</Text>
        <Pill label="EV only" />
      </View>
      <Text weight="bold" className="text-3xl text-primary">
        {riel(20000)}
      </Text>
      <Text className="text-sm text-muted">{`${t('for')} ${EV_BONUS_TARGET} ${t('trips')}`}</Text>
      <Progress value={n} max={EV_BONUS_TARGET} />
      <Text className="text-sm text-muted">{`${n}/${EV_BONUS_TARGET} ${t('trips ·')} ${EV_BONUS_TARGET - n} ${t('to go')}`}</Text>
    </Card>
  )
}

type BonusProps = { dates: string; hours: string; text: string; amt: number; label?: string; pill?: string }

function Bonus({ dates, hours, text, amt, label = 'Bonus earned', pill = 'Ended' }: BonusProps) {
  const { t } = useT()
  return (
    <Card className="gap-2">
      <View className="flex-row justify-between">
        <Text weight="semibold">{dates}</Text>
        <Pill label={pill} tone={pill === 'Ended' ? 'grey' : 'green'} />
      </View>
      <Text className="text-sm text-muted">{hours}</Text>
      <Text>{`🎉 ${t(text)}`}</Text>
      <View className="flex-row justify-between">
        <Text className="text-muted">{label}</Text>
        <Text weight="bold">{riel(amt)}</Text>
      </View>
    </Card>
  )
}

export function Incentives() {
  const { ev, evTrips, trips } = useDriver()
  const [tab, setTab] = useState('Today')
  return (
    <Screen title="Incentives" right={<HelpAi />} tabs={<BottomNav kind="money" active="incentives" />}>
      <Segmented items={['Today', 'Upcoming', 'Ended']} value={tab} onChange={setTab} />
      {tab === 'Ended' ? (
        <>
          <Bonus dates="20 – 25 Apr" hours="12:00 AM – 12:00 AM" text="Complete trips to earn a bonus on top of your fares." amt={40000} />
          <Bonus dates="9 – 15 Apr" hours="4:00 PM – 6:59 PM" text="Peak-hour bonus for evening trips." amt={100000} />
        </>
      ) : !ev ? (
        <>
          <View className="items-center">
            <Asset name="gift" size={68} />
          </View>
          <Empty text={tab === 'Today' ? 'No incentives available today.' : 'No upcoming incentives yet.'} />
          <Text className="text-center text-muted">Want to earn more? Try an EV for a day.</Text>
          <Banner offer={offerById('rent')} onOpen={nav.offer} />
        </>
      ) : tab === 'Today' ? (
        <>
          <DailyReward trips={trips.length} />
          <EVBonus done={18 + evTrips} />
        </>
      ) : (
        <Bonus dates="Sat 13 – Sun 14" hours="4:00 PM – 7:59 PM" text="Weekend peak: EV drivers get ៛1,000 extra per trip." amt={1000} label="Per trip" pill="EV only" />
      )}
    </Screen>
  )
}

export function Wallet() {
  const { ev, wallets, charge, chargingIncluded, grabPrice, discount } = useDriver()
  return (
    <Screen title="Wallet" right={<HelpAi />} tabs={<BottomNav kind="money" active="wallet" />}>
      <Group>
        <Row icon="wallet" tone="grey" title="Credit Wallet" sub={riel(wallets.credit)} onPress={() => nav.push('credit')} />
        <Row icon="wallet" title="Cash Wallet" sub={riel(wallets.cash)} onPress={() => nav.push('cash')} />
      </Group>
      {ev ? (
        <>
          <Text weight="bold">Charging</Text>
          {chargingIncluded ? (
          <Group>
            <Row icon="bolt" title="Charging included in your rent" onPress={() => nav.push('charging')} />
          </Group>
          ) : (
          <Group>
            <Row
              icon="bolt"
              title={charge.linked ? networkOf(charge.network).name : 'Charging'}
              sub={charge.linked ? `${riel(charge.balance)} · Grab price ${rate(grabPrice)}/kWh` : `Link to pay ${rate(grabPrice)}/kWh`}
              right={charge.linked ? undefined : <Pill label={`-${discount}%`} />}
              onPress={() => nav.push('charging')}
            />
          </Group>
          )}
          <Pressable onPress={() => nav.push('invite')}>
            <BannerImg src="/banners/invite_friends.png" alt="Invite a friend to drive an EV and get 40,000 riel" />
          </Pressable>
        </>
      ) : (
        <Banner offer={offerById('loan')} onOpen={nav.offer} />
      )}
    </Screen>
  )
}

type DetailRow = { icon: IconName; title: string; to: Route }

function WalletDetail({ title, label, amount, rows, note }: { title: string; label: string; amount: number; rows: DetailRow[]; note?: string }) {
  return (
    <Screen title={title} back>
      <Card className="items-center gap-1 bg-surface">
        <Asset name="wallet" size={64} />
        <Text className="text-muted">{label}</Text>
        <Text weight="bold" className="text-3xl text-primary">
          {riel(amount)}
        </Text>
        {note && <Text className="text-center text-sm text-muted">{note}</Text>}
      </Card>
      <Group>
        {rows.map((r) => (
          <Row key={r.title} icon={r.icon} tone="grey" title={r.title} onPress={() => nav.push(r.to)} />
        ))}
      </Group>
    </Screen>
  )
}

export function CreditWallet() {
  const { t } = useT()
  const { wallets } = useDriver()
  return (
    <WalletDetail
      title="Credit Wallet"
      label="Credit balance"
      amount={wallets.credit}
      note={t('Keep at least {min} to receive bookings.', { min: riel(MIN_WALLET) })}
      rows={[
        { icon: 'plus', title: 'Top up from Cash Wallet', to: 'topup' },
        { icon: 'bank', title: 'Top up with other methods', to: 'topupother' },
        { icon: 'history', title: 'Transaction history', to: 'txns' },
      ]}
    />
  )
}

export function CashWallet() {
  const { wallets } = useDriver()
  return (
    <WalletDetail
      title="Cash Wallet"
      label="Cash balance"
      amount={wallets.cash}
      rows={[
        { icon: 'out', title: 'Cash out', to: 'cashout' },
        { icon: 'history', title: 'Transaction history', to: 'txns' },
      ]}
    />
  )
}

export function Transfer({ mode }: { mode: 'cashout' | 'topup' | 'charge' }) {
  const { t } = useT()
  const { wallets, charge, transfer } = useDriver()
  const [amt, setAmt] = useState('')
  const [done, setDone] = useState(false)
  const n = Number(amt.replace(/[^0-9]/g, ''))
  const to = {
    cashout: { name: 'Bank account', sub: '****6608', icon: 'bank' as const },
    charge: { name: networkOf(charge.network).name, sub: riel(charge.balance), icon: 'bolt' as const },
    topup: { name: 'Credit Wallet', sub: riel(wallets.credit), icon: 'wallet' as const },
  }[mode]
  const title = { cashout: 'Cash out', topup: 'Top up', charge: t('Add to {net}', { net: networkOf(charge.network).name }) }[mode]
  const doneMsg = { cashout: 'Cash out requested', topup: 'Top up successful', charge: t('Added to {net}', { net: networkOf(charge.network).name }) }[mode]
  const side = (label: string, icon: IconName, name: string, sub: string) => (
    <View className="flex-1 items-center gap-1">
      <Text className="text-xs text-muted">{label}</Text>
      <Icon name={icon} color="#008F45" />
      <Text weight="semibold" className="text-center">
        {name}
      </Text>
      <Text className="text-sm text-muted">{sub}</Text>
    </View>
  )

  return (
    <Screen title={title} back>
      <Card className="flex-row items-center">
        {side('From', 'wallet', 'Cash Wallet', riel(wallets.cash))}
        <Text className="text-xl text-muted">→</Text>
        {side('To', to.icon, to.name, to.sub)}
      </Card>
      {done ? (
        <Card className="gap-2 bg-primary-soft">
          <Text weight="bold">{`✓ ${t(doneMsg)}`}</Text>
          <Text className="text-muted">{`${riel(n)} ${t('moved.')}`}</Text>
          {mode === 'charge' && <Button label="Done" onPress={nav.pop} />}
        </Card>
      ) : (
        <>
          <Text className="text-sm text-muted">Amount (៛)</Text>
          <TextInput
            className="min-h-14 rounded-2xl border border-line px-4 text-2xl text-ink"
            keyboardType="number-pad"
            placeholder="0"
            value={amt}
            onChangeText={setAmt}
          />
          <View className="flex-row gap-2">
            {[10000, 20000, 50000].map((v) => (
              <Button key={v} variant="outline" className="flex-1 px-2" label={riel(v)} disabled={v > wallets.cash} onPress={() => setAmt(String(v))} />
            ))}
          </View>
          {n > wallets.cash && <Text className="text-danger">Amount is more than your Cash Wallet balance.</Text>}
          <Button
            label={mode === 'charge' ? 'Add' : title}
            disabled={!(n > 0 && n <= wallets.cash)}
            onPress={() => {
              transfer(mode, n)
              setDone(true)
            }}
          />
        </>
      )}
    </Screen>
  )
}

export function Txns() {
  const { txns } = useDriver()
  return (
    <Screen title="Transaction history" back>
      <Group>
        {txns.map(([name, date, amount], i) => (
          <Row
            key={i}
            title={name}
            sub={date}
            right={
              <Text weight="bold" className={amount.startsWith('+') ? 'text-primary' : ''}>
                {amount}
              </Text>
            }
          />
        ))}
      </Group>
    </Screen>
  )
}
