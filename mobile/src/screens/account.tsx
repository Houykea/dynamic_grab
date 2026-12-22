import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Asset } from '@/components/asset'
import { BigButton, BottomNav, Card, Field, Group, IconButton, LangToggle, Problem, Row, Screen, Section } from '@/components/page'
import { Text } from '@/components/text'
import { useT } from '@/lib/i18n'
import { nav } from '@/lib/nav'
import { useDriver, useView } from '@/lib/store'
import { ProfileFacts, SignOut, VEHICLES, useSend } from '@/screens/auth'
import { SAY, currentOf } from '@/screens/loans'

function LangSwitch() {
  const { lang, setLang } = useT()
  return (
    <View className="flex-row rounded-2xl bg-surface p-1">
      {(['km', 'en'] as const).map((l) => (
        // colours as styles: class names that change after the first render don't update on the web
        <Pressable key={l} accessibilityRole="radio" accessibilityState={{ checked: lang === l }} onPress={() => setLang(l)} className="min-h-12 flex-1 items-center justify-center rounded-xl" style={{ backgroundColor: lang === l ? '#008F45' : 'transparent' }}>
          <Text weight="semibold" style={{ color: lang === l ? '#fff' : '#5E6670' }}>
            {l === 'km' ? 'ខ្មែរ' : 'English'}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

export function Account() {
  const { t } = useT()
  const { hasNews } = useDriver()
  const { profile, record, requests } = useView()
  const mine = currentOf(requests)
  const vehicle = VEHICLES.find(([v]) => v === profile.vehicle)![1]
  return (
    <Screen title="Account" right={<IconButton name="gear" label="Settings" onPress={nav.settings} />} tabs={<BottomNav active="account" />}>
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
        <Row icon="user" title="Your details" onPress={nav.settings} />
      </Group>

      <Card className="gap-2 bg-surface">
        <Text weight="semibold" className="text-center text-muted">
          {[t(vehicle), profile.grabDriverId].filter(Boolean).join(' · ')}
        </Text>
        {record && (
          <View className="flex-row">
            {[
              [String(record.grabMonths), 'Months with Grab'],
              [String(record.tripsPerMonth), 'Trips a month'],
              [record.rating.toFixed(1), 'Rating'],
            ].map(([v, l]) => (
              <View key={l} className="flex-1 items-center px-1">
                <Text weight="bold">{v}</Text>
                <Text className="text-center text-xs text-muted">{l}</Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Text weight="bold">Electric vehicles</Text>
      <Group>
        <Row icon="bank" title="EV Smart Loan" sub={mine && record ? t(SAY[mine.stage], { p: mine.partner, maker: mine.maker }) : t('Loans and rentals that fit you.')} onPress={() => nav.tab('smartloan')} />
      </Group>
      <SignOut />
    </Screen>
  )
}

/** The driver's details and password. */
export function Settings() {
  return (
    <Screen title="Settings" onBack={nav.back} right={<LangToggle />}>
      <Section title="Your details">
        <ProfileFacts />
      </Section>
      <Password />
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
