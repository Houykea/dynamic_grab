import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, type IconName } from '@/components/icon'
import { BottomNav, HelpAi, Screen } from '@/components/screen'
import { DateStrip, Empty, IconButton, Segmented, Sheet } from '@/components/ui/bits'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Group, Row } from '@/components/ui/row'
import { Text } from '@/components/ui/text'
import { Asset, Tiles, type AssetName } from '@/components/asset'
import { UC_PHONE_MASKED, UC_PRICE, networkOf, rate } from '@/data/chargeData'
import { riel } from '@/data/types'
import { useT } from '@/lib/i18n'
import { PLANS, needsCall } from '@/data/plans'
import { nav, openArticle, useDriver } from '@/lib/store'
import { cn } from '@/lib/utils'

/* ---------- Inbox ---------- */
const shortDate = (at: string) => {
  const d = new Date(at)
  return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString([], { day: '2-digit', month: 'short' })
}
const MESSAGES = [
  ['Credit Topup Successful', 'You have successfully topped up your Credit Wallet.', '05 May'],
  ['Credit Topup Successful', 'You have successfully topped up your Credit Wallet.', '05 May'],
  ['Safety reminder', 'Rainy season: slow down and check your brakes.', '03 May'],
  ['Credit Topup Successful', 'You have successfully topped up your Credit Wallet.', '03 May'],
  ['Credit Topup Successful', 'You have successfully topped up your Credit Wallet.', '02 May'],
]

function Message({ icon, title, sub, date, onPress }: { icon: IconName; title: string; sub: string; date: string; onPress?: () => void }) {
  return (
    <Row
      icon={icon}
      title={title}
      sub={sub}
      right={<Text className="text-xs text-muted">{date}</Text>}
      onPress={onPress}
    />
  )
}

export function Inbox() {
  const { t } = useT()
  const { ev, charge, leadSaved, journey, chargingIncluded, grabPrice, discount, portal } = useDriver()
  // Every step Grab, the bank or the maker takes on this driver's loan, newest first
  const loanNews = portal?.driver && portal.driver.stage !== 'lead' ? portal.driver.events.filter((e) => e.by !== 'Driver app').slice().reverse() : []
  const [tab, setTab] = useState('All')
  const [query, setQuery] = useState('')
  const last = charge.sessions[0]
  const messages = MESSAGES.filter(([title, sub]) => `${t(title)} ${t(sub)}`.toLowerCase().includes(query.toLowerCase()))
  return (
    <Screen
      title="Inbox"
      right={
        <>
          <Pressable accessibilityRole="button" onPress={() => nav.push('chats')} className="ml-2 min-h-10 flex-row items-center gap-1 rounded-full bg-surface px-3">
            <Icon name="chat" size={20} />
            <Text className="text-sm">Chats</Text>
            <Text weight="bold" className="text-sm text-danger">
              2
            </Text>
          </Pressable>
          <IconButton name="sparkle" label="Assistant" onPress={() => nav.push('assistant')} />
        </>
      } tabs={<BottomNav kind="main" active="inbox" />}>
      <TextInput className="min-h-12 rounded-2xl bg-surface px-4 text-lg text-ink" placeholder={t('Search')} value={query} onChangeText={setQuery} />
      <Segmented items={['All', 'Promos', 'Updates (9+)']} value={tab} onChange={setTab} />
      <Group>
        {tab !== 'Promos' &&
          loanNews.map((e, i) => (
            <Message key={'loan' + i} icon="bank" title={`${e.by} · ${t('EV Smart Loan')}`} sub={e.text} date={shortDate(e.at)} onPress={() => nav.reset('smartloan')} />
          ))}
        {needsCall(journey) && tab !== 'Promos' && (
          <Message icon="shield" title="Grab will call you about your EV payment" sub="Unpaid for more than 3 days." date="Now" onPress={() => nav.apply(journey!.way)} />
        )}
        {ev && tab !== 'Promos' && last && last.saved > 0 && (
          <Message icon="bolt" title={`${t('You saved')} ${riel(last.saved)} ${t('on charging')}`} sub={`${t(last.place)} · ${last.kwh.toFixed(1)} ${t('kWh at the Grab price')}`} date="Now" onPress={() => nav.push('charging')} />
        )}
        {ev && !chargingIncluded && tab !== 'Promos' && (
          <Message
            icon="link"
            title={charge.linked ? t('{net} linked ✓', { net: networkOf(charge.network).name }) : t('Link Charge+: pay {p}% less', { p: discount })}
            sub={charge.linked ? `Grab price ${rate(grabPrice)}/kWh is on.` : `Grab price ${rate(grabPrice)}/kWh instead of ${rate(UC_PRICE)}.`}
            date="Today"
            onPress={() => nav.push('charging')}
          />
        )}
        {ev && tab !== 'Promos' && (
          <Message icon="shield" title="Welcome to Grab EV" sub="Your EV is approved. Warranty and 24/7 help are on." date="Today" onPress={() => nav.push('evwelcome')} />
        )}
        {!ev && leadSaved && tab !== 'Promos' && (
          <Message icon="bolt" title="EV interest received" sub="Thanks! Our EV team will call you within 2 days." date="Now" onPress={() => nav.push('tryev')} />
        )}
        {!ev && tab !== 'Updates (9+)' && (
          <Message icon="car" title="📌 Switch your LPG tuk-tuk to an EV" sub="Rent one or get a loan from a partner. See who offers it." date="Pinned" onPress={() => nav.push('tryev')} />
        )}
        {tab !== 'Promos' &&
          messages.map(([title, sub, date], i) => <Message key={i} icon={title.startsWith('Safety') ? 'shield' : 'wallet'} title={title} sub={sub} date={date} onPress={() => router.push({ pathname: '/message', params: { title, body: sub, date } })} />)}
      </Group>
    </Screen>
  )
}

/* ---------- Hourly bookings ---------- */
const DAYS = [
  { d: 'Today', n: 8 },
  { d: 'Mon', n: 9 },
  { d: 'Tue', n: 10 },
  { d: 'Wed', n: 11 },
  { d: 'Thu', n: 12 },
  { d: 'Fri', n: 13 },
  { d: 'Sat', n: 14 },
]
const SLOTS = [
  ['16:00 – 17:00', '៛8,000'],
  ['17:00 – 18:00', '៛8,000'],
  ['18:00 – 19:00', '៛5,000'],
]

export function Bookings() {
  const { t } = useT()
  const { bottom } = useSafeAreaInsets()
  const [view, setView] = useState('Slots')
  const [kind, setKind] = useState('Hourly guarantee')
  const [day, setDay] = useState(8)
  const { booked, toggleBooking: toggle } = useDriver()

  return (
    <Screen
      title={view === 'Slots' ? 'Book guaranteed earnings' : 'My bookings'}
      back={() => nav.reset('home')}
      right={<IconButton name="sparkle" label="Assistant" onPress={() => nav.push('assistant')} />}
      tabs={
        <View className="flex-row border-t border-line" style={{ paddingBottom: bottom }}>
          {(
            [
              ['list', 'Slots'],
              ['calendar', 'My bookings'],
            ] as const
          ).map(([icon, label]) => (
            <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: view === label }} onPress={() => setView(label)} className="min-h-16 flex-1 items-center justify-center py-1.5">
              <Icon name={icon} color={view === label ? '#008F45' : '#5E6670'} />
              <Text className={cn('text-xs', view === label ? 'text-primary' : 'text-muted')}>{label}</Text>
            </Pressable>
          ))}
        </View>
      }
    >
      {view === 'Slots' ? (
        <>
          <DateStrip days={DAYS} selected={day} onSelect={setDay} />
          <Segmented items={['Hourly guarantee', 'Shift']} value={kind} onChange={setKind} />
          {kind === 'Shift' ? (
            <Empty text="No shifts open for this day." />
          ) : (
            <Group>
              {SLOTS.map(([time, amount]) => {
                const k = `${day} ${time}`
                const on = booked.includes(k)
                return (
                  <View key={time} className="flex-row items-center gap-3 py-3">
                    <View className="flex-1">
                      <Text weight="semibold">{time}</Text>
                      <Text className="text-xs text-primary">● Peak zone · Daun Penh</Text>
                      <Text className="text-sm text-muted">{`${amount} ${t('per hour')}`}</Text>
                    </View>
                    <Button variant={on ? 'primary' : 'outline'} label={on ? 'Booked ✓' : 'Book'} onPress={() => toggle(k)} />
                  </View>
                )
              })}
            </Group>
          )}
        </>
      ) : booked.length ? (
        <Group>
          {booked.map((k) => (
            <Row
              key={k}
              title={k.slice(k.indexOf(' ') + 1)}
              sub={`${k.split(' ')[0]} ${t('May')}`}
              right={<Button variant="outline" label="Cancel" onPress={() => toggle(k)} />}
            />
          ))}
        </Group>
      ) : (
        <>
          <View className="items-center pt-6">
            <Asset name="calendar" size={68} />
          </View>
          <Text weight="bold" className="text-center">
            No bookings yet
          </Text>
          <Text className="text-center text-muted">Book a slot to lock in hourly earnings.</Text>
        </>
      )}
    </Screen>
  )
}

/* ---------- Account ---------- */
function LangSwitch() {
  const { lang, setLang } = useT()
  return (
    <View className="flex-row rounded-2xl bg-surface p-1">
      {(['km', 'en'] as const).map((l) => (
        <Pressable
          key={l}
          accessibilityRole="radio"
          accessibilityState={{ checked: lang === l }}
          onPress={() => setLang(l)}
          className={cn('min-h-12 flex-1 items-center justify-center rounded-xl', lang === l && 'bg-primary')}
        >
          <Text weight="semibold" className={lang === l ? 'text-white' : 'text-muted'}>
            {l === 'km' ? 'ខ្មែរ' : 'English'}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

type Shortcut = [AssetName, string, () => void]

export function Account() {
  const { t } = useT()
  const { ev, vehicle, charge, plan, journey, unlink, switchMode, chargingIncluded, tools: showTools } = useDriver()
  const [confirm, setConfirm] = useState(false)
  const [allTools, setAllTools] = useState(false)
  const tools: Shortcut[] = [
    ['chat', 'Messages', () => nav.reset('inbox')],
    ['calendar', 'Bookings', () => nav.reset('bookings')],
    ['bulb', 'Tips', () => openArticle('tips')],
    ['gift', 'Incentives', () => nav.reset('incentives')],
  ]
  const more: Shortcut[] = [
    ['crown', 'Benefits', () => openArticle('benefits')],
    ['money', 'Referrals', () => nav.push('invite')],
    ['phone', 'Help centre', () => nav.push('support')],
  ]
  const tile = ([asset, label, go]: Shortcut) => ({
    asset,
    label,
    onPress: () => {
      setAllTools(false)
      go()
    },
  })

  return (
    <Screen
      right={
        <>
          <IconButton name="gear" label="Settings" onPress={() => nav.push('settings')} />
          <HelpAi />
        </>
      }
      title=""
      tabs={<BottomNav kind="main" active="account" />}
    >
      <Text className="text-sm text-muted">ភាសា / Language</Text>
      <LangSwitch />
      <View className="flex-row items-center gap-3 rounded-3xl bg-forest p-4">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-white">
          <Text weight="bold" className="text-2xl text-forest">
            D
          </Text>
        </View>
        <View className="flex-1">
          <Text weight="bold" className="text-2xl text-white">
            Dara Sok
          </Text>
          <Text className="text-white">★ 5.0</Text>
        </View>
        <Asset name="tuktuk" size={64} />
      </View>

      {ev ? (
        <Card className="flex-row items-center gap-3 border-primary bg-primary-soft">
          <View className="flex-1 gap-1">
            <Text className="text-sm text-muted">Your plan now</Text>
            <Text weight="bold" className="text-2xl text-primary">
              {PLANS[plan][0]}
            </Text>
            <Text>{PLANS[plan][1]}</Text>
            <Text className="text-sm text-muted">{`${t(vehicle.kind)} · ${vehicle.plate}`}</Text>
          </View>
          <Asset name="battery" size={48} />
        </Card>
      ) : (
        <>
          <Card className="gap-2 bg-surface">
            <Text weight="semibold" className="text-center text-muted">
              {`${t(vehicle.kind)} · ${vehicle.plate}${vehicle.status === 'review' ? ` · ${t('In review')}` : ''}`}
            </Text>
            <View className="flex-row">
              {[
                ['✓ 100%', 'Acceptance'],
                ['○ 100%', 'Completion'],
                ['✕ 0.0%', 'Cancellation'],
              ].map(([v, l]) => (
                <View key={l} className="flex-1 items-center">
                  <Text weight="bold">{v}</Text>
                  <Text className="text-xs text-muted">{l}</Text>
                </View>
              ))}
            </View>
          </Card>
          <Text weight="bold">My tools</Text>
          <Tiles items={[...tools.slice(0, 3).map(tile), { asset: 'crown', label: 'See all', onPress: () => setAllTools(true) }]} />
        </>
      )}

      {journey && (
        <Group>
          <Row icon="bank" title={ev ? 'My plan and payments' : 'View my plan'} sub={PLANS[journey.way][0]} onPress={() => nav.apply(journey.way)} />
        </Group>
      )}

      <Text weight="bold">{ev ? 'Your EV' : 'Electric vehicles'}</Text>
      <Group>
        {ev && <Row icon="shield" title="Warranty & service" sub="Battery 5 yrs · partner centres" onPress={() => nav.push('warranty')} />}
        {ev && <Row icon="bolt" title="Charging" sub={chargingIncluded ? 'Charging included in your rent' : 'Charge+ · Grab price'} onPress={() => nav.push('charging')} />}
        {ev && <Row icon="gift" title="Invite friends" sub="៛40,000 per friend" onPress={() => nav.push('invite')} />}
        {!ev && <Row icon="bolt" title="Try out EV" sub="Ways to get an EV" onPress={() => nav.push('tryev')} />}
      </Group>

      {ev && !chargingIncluded && (
        <>
          <Text weight="bold">Linked accounts</Text>
          <Group>
            <Row
              icon="link"
              title={charge.linked ? networkOf(charge.network).name : 'Charging network'}
              sub={charge.linked ? `${t('Linked · ')}${UC_PHONE_MASKED}` : 'Charge+ or UnifyCharge · link to get the Grab price'}
              right={
                <Button
                  variant={charge.linked ? 'outline' : 'primary'}
                  label={charge.linked ? 'Unlink' : 'Link'}
                  onPress={() => (charge.linked ? setConfirm(true) : nav.push('charging'))}
                />
              }
            />
          </Group>
        </>
      )}

      {showTools && (
        <Pressable className="min-h-12 items-center justify-center rounded-2xl border border-dashed border-line" onPress={() => switchMode(ev ? 'petrol' : 'ev')}>
          <Text className="text-muted">{`${t('View as')} ${t(ev ? 'petrol (LPG) driver' : 'EV driver')}`}</Text>
        </Pressable>
      )}

      {confirm && (
        <Sheet onClose={() => setConfirm(false)}>
          <Text weight="bold" className="text-xl">
            {t('Unlink {net}?', { net: networkOf(charge.network).name })}
          </Text>
          <Text className="text-muted">{`${t("You'll pay")} ${rate(UC_PRICE)}${t('/kWh again. Your balance stays with {net}.', { net: networkOf(charge.network).name })}`}</Text>
          <Button
            variant="danger"
            label="Unlink"
            onPress={() => {
              setConfirm(false)
              unlink()
            }}
          />
          <Button variant="outline" label="Keep linked" onPress={() => setConfirm(false)} />
        </Sheet>
      )}
      {allTools && (
        <Sheet onClose={() => setAllTools(false)}>
          <Text weight="bold" className="text-xl">
            My tools
          </Text>
          <Tiles items={[...tools, ...more].map(tile)} />
        </Sheet>
      )}
    </Screen>
  )
}
