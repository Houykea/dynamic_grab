import { useState } from 'react'
import { Pressable, Switch, View } from 'react-native'
import { Asset, type AssetName } from '@/components/asset'
import { BigButton, BottomNav, Card, Field, Group, IconButton, Problem, Row, Screen, Section, Tiles } from '@/components/page'
import { Text } from '@/components/text'
import { HelpAi } from '@/demo/components/screen'
import { UC_PHONE_MASKED, UC_PRICE, networkOf, rate } from '@/demo/data/chargeData'
import { nav as go, openArticle, useDemo } from '@/demo/store'
import { Sheet } from '@/demo/ui/bits'
import { Button } from '@/demo/ui/button'
import { DemoTag } from '@/demo/ui/tag'
import { useT } from '@/lib/i18n'
import { nav } from '@/lib/nav'
import { useDriver, useView } from '@/lib/store'
import { ProfileFacts, SignOut, VEHICLES, useSend } from '@/screens/auth'
import { PLAN_TITLE, SAY, currentOf } from '@/screens/loans'

function LangSwitch() {
  const { lang, setLang } = useT()
  return (
    <View className="flex-row rounded-2xl bg-surface p-1">
      {(['km', 'en'] as const).map((l) => (
        // colours as styles: class names that change after the first render don't update on the web
        <Pressable key={l} accessibilityRole="radio" accessibilityState={{ checked: lang === l }} onPress={() => setLang(l)} className="min-h-12 flex-1 items-center justify-center rounded-xl" style={{ backgroundColor: lang === l ? '#0B7A45' : 'transparent' }}>
          <Text weight="semibold" style={{ color: lang === l ? '#fff' : '#66756c' }}>
            {l === 'km' ? 'ខ្មែរ' : 'English'}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

type Shortcut = [AssetName, string, () => void]
const TOOLS: Shortcut[] = [
  ['bulb', 'Tips', () => openArticle('tips')],
  ['gift', 'Incentives', () => go.reset('incentives')],
  ['crown', 'Benefits', () => openArticle('benefits')],
]
const MORE: Shortcut[] = [
  ['money', 'Referrals', () => go.push('invite')],
  ['phone', 'Help centre', () => go.push('support')],
]

export function Account() {
  const { t } = useT()
  const { hasNews } = useDriver()
  const { profile, record, requests } = useView()
  const { ev, mine: myEv, vehicle, charge, unlink, chargingIncluded, tools: showTools, switchMode } = useDemo()
  const [confirm, setConfirm] = useState(false)
  const [allTools, setAllTools] = useState(false)
  const mine = currentOf(requests)
  const tile = ([asset, label, open]: Shortcut) => ({
    asset,
    label,
    onPress: () => {
      setAllTools(false)
      open()
    },
  })
  return (
    <Screen
      title=""
      right={
        <>
          <IconButton name="gear" label="Settings" onPress={nav.settings} />
          <HelpAi />
        </>
      }
      tabs={<BottomNav active="account" />}
    >
      <Text className="text-sm text-muted">ភាសា / Language</Text>
      <LangSwitch />
      <View className="flex-row items-center gap-3 rounded-3xl bg-forest p-4">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-white">
          <Text weight="bold" className="text-2xl text-forest">
            {[...profile.name][0].toUpperCase()}
          </Text>
        </View>
        <View className="flex-1">
          <Text weight="bold" className="text-2xl text-white" numberOfLines={2}>
            {profile.name}
          </Text>
          {record && <Text className="text-white">{`★ ${record.rating.toFixed(1)}`}</Text>}
        </View>
        {profile.vehicle === 'tuktuk' && <Asset name="tuktuk" size={64} />}
      </View>

      <Group>
        <Row icon="bell" title="Inbox" right={hasNews && <View className="h-2.5 w-2.5 rounded-full bg-danger" />} onPress={nav.inbox} />
        <Row icon="calendar" title="Bookings" sub="Book guaranteed earnings" right={<DemoTag />} onPress={() => go.push('bookings')} />
      </Group>

      {ev ? (
        <Card className="flex-row items-center gap-3 border-primary bg-primary-soft">
          <View className="flex-1 gap-1">
            <View className="flex-row items-center gap-2">
              <Text className="text-sm text-muted">Your plan now</Text>
              {!myEv && <DemoTag />}
            </View>
            <Text weight="bold" className="text-2xl text-primary">
              {myEv ? PLAN_TITLE[myEv.plan] : 'My own EV'}
            </Text>
            <Text>{myEv ? myEv.partner : 'Registered to me'}</Text>
            <Text className="text-sm text-muted">{[t(vehicle.model), vehicle.plate].filter(Boolean).join(' · ')}</Text>
          </View>
          <Asset name="battery" size={48} />
        </Card>
      ) : (
        <>
          <Card className="gap-2 bg-surface">
            <View className="flex-row items-center justify-center gap-2">
              <Text weight="semibold" className="text-center text-muted">
                {[t(VEHICLES.find(([v]) => v === profile.vehicle)![1]), profile.grabDriverId].filter(Boolean).join(' · ')}
              </Text>
              {!record && <DemoTag />}
            </View>
            <View className="flex-row">
              {(record
                ? [
                    [String(record.grabMonths), 'Months with Grab'],
                    [String(record.tripsPerMonth), 'Trips a month'],
                    [record.rating.toFixed(1), 'Rating'],
                  ]
                : [
                    ['✓ 100%', 'Acceptance'],
                    ['○ 100%', 'Completion'],
                    ['✕ 0.0%', 'Cancellation'],
                  ]
              ).map(([v, l]) => (
                <View key={l} className="flex-1 items-center px-1">
                  <Text weight="bold">{v}</Text>
                  <Text className="text-center text-xs text-muted">{l}</Text>
                </View>
              ))}
            </View>
          </Card>
          <Text weight="bold">My tools</Text>
          <Tiles items={[...TOOLS.map(tile), { asset: 'crown', label: 'See all', onPress: () => setAllTools(true) }]} />
        </>
      )}

      <Text weight="bold">{ev ? 'Your EV' : 'Electric vehicles'}</Text>
      <Group>
        <Row icon="bank" title="EV Smart Loan" sub={mine && record ? t(SAY[mine.stage], { p: mine.partner, maker: mine.maker }) : t('Loans and rentals that fit you.')} onPress={() => nav.tab('smartloan')} />
        {!ev && <Row icon="bolt" title="Try out EV" sub="Ways to get an EV" onPress={() => go.push('tryev')} />}
        {ev && <Row icon="shield" title="Warranty & service" sub="Battery 5 yrs · partner centres" right={<DemoTag />} onPress={() => go.push('warranty')} />}
        {ev && <Row icon="bolt" title="Charging" sub={chargingIncluded ? 'Charging included in your rent' : 'Charge+ · Grab price'} right={<DemoTag />} onPress={() => go.push('charging')} />}
        {ev && <Row icon="gift" title="Invite friends" sub="៛40,000 per friend" right={<DemoTag />} onPress={() => go.push('invite')} />}
      </Group>

      {ev && !chargingIncluded && (
        <>
          <View className="flex-row items-center gap-2">
            <Text weight="bold">Linked accounts</Text>
            <DemoTag />
          </View>
          <Group>
            <Row
              icon="link"
              title={charge.linked ? networkOf(charge.network).name : 'Charging network'}
              sub={charge.linked ? `${t('Linked · ')}${UC_PHONE_MASKED}` : 'Charge+ or UnifyCharge · link to get the Grab price'}
              right={
                <Button
                  variant={charge.linked ? 'outline' : 'primary'}
                  label={charge.linked ? 'Unlink' : 'Link'}
                  onPress={() => (charge.linked ? setConfirm(true) : go.push('charging'))}
                />
              }
            />
          </Group>
        </>
      )}

      {showTools && <Button variant="outline" label={ev ? 'View as petrol driver' : 'View as EV driver'} onPress={() => switchMode(!ev)} />}
      <SignOut />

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
          <Tiles items={[...TOOLS, ...MORE].map(tile)} />
        </Sheet>
      )}
    </Screen>
  )
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View className="min-h-14 flex-row items-center gap-3">
      <Text weight="semibold" className="flex-1">
        {label}
      </Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: '#0B7A45' }} />
    </View>
  )
}

/** Language, jobs (made up), and the driver's real details and password. */
export function Settings() {
  const { ev, auto, setAuto, online, setOnline, switchMode, restart, tools, setTools } = useDemo()
  return (
    <Screen title="Settings" onBack={nav.back}>
      <Text weight="bold">Language</Text>
      <LangSwitch />
      <View className="flex-row items-center gap-2">
        <Text weight="bold">Jobs</Text>
        <DemoTag />
      </View>
      <Group>
        <Toggle label="Online" value={online} onChange={setOnline} />
        <Toggle label="Accept jobs automatically" value={auto} onChange={setAuto} />
      </Group>
      <Section title="Your details">
        <ProfileFacts />
      </Section>
      <Password />
      {tools && (
        <>
          <Text weight="bold">Tools</Text>
          <Button variant="outline" label={ev ? 'View as petrol driver' : 'View as EV driver'} onPress={() => switchMode(!ev)} />
          <Button variant="outline" label="Reset app data" onPress={restart} />
        </>
      )}
      {/* A long press shows or hides the tools for presenting the app. They change only the made-up side */}
      <Pressable onLongPress={() => setTools(!tools)} delayLongPress={800}>
        <Text className="text-center text-xs text-muted">Grab Driver · 5.312.0</Text>
      </Pressable>
    </Screen>
  )
}

function Password() {
  const { changePassword } = useDriver()
  const { busy, problem, send } = useSend()
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const save = async () => {
    if (!(await send(() => changePassword(current, password)))) return
    setCurrent('')
    setPassword('')
    setOpen(false)
    setDone(true)
  }
  return (
    <Section title="Password">
      {open ? (
        <View className="gap-3">
          <Field label="Current password" value={current} onChangeText={setCurrent} secret autoComplete="current-password" />
          <Field label="New password" hint="8 characters or more" value={password} onChangeText={setPassword} secret autoComplete="new-password" />
          {!!problem && <Problem text={problem} />}
          <BigButton label={busy ? 'Saving…' : 'Save new password'} disabled={!current || password.length < 8 || busy} onPress={save} />
        </View>
      ) : (
        <>
          {done && (
            <Text weight="semibold" className="text-primary">
              Your password is changed. Other devices are signed out.
            </Text>
          )}
          <BigButton outline label="Change password" onPress={() => setOpen(true)} />
        </>
      )}
    </Section>
  )
}
