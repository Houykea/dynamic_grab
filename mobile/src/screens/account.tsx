import { useState } from 'react'
import { View } from 'react-native'
import { BigButton, BottomNav, Fact, Field, GlassPage, GlassTabs, Problem, Section, StatRow } from '@/components/page'
import { Text } from '@/components/text'
import { usd } from '@/data/loans'
import { useT } from '@/lib/i18n'
import { useDriver, useView } from '@/lib/store'
import { ProfileFacts, SignOut, useSend } from '@/screens/auth'

export function Account() {
  const { lang, setLang, t, date } = useT()
  const { record } = useView()
  return (
    <GlassPage title="Account" tabs={<BottomNav active="account" />}>
      <Section title="About you">
        <ProfileFacts />
      </Section>
      <Section title="Your Grab record">
        <StatRow
          items={[
            [t('Months with Grab'), String(record.grabMonths)],
            [t('Trips a month'), String(record.tripsPerMonth)],
            [t('Rating'), record.rating.toFixed(1)],
          ]}
        />
        {record.monthly.map((m) => (
          <Fact key={m.month} name={date(m.month + '-01', { month: 'long', year: 'numeric' })} value={usd(m.earnings_usd)} />
        ))}
        <Fact strong name="Average a month" value={usd(record.avgMonthly)} />
        <Text className="text-xs text-muted">{t('Checked by Grab on {date}. A bank or EV maker sees this only when you apply and agree.', { date: date(record.checkedAt) })}</Text>
      </Section>
      <Section title="Language">
        <GlassTabs items={['ខ្មែរ', 'English']} value={lang === 'km' ? 'ខ្មែរ' : 'English'} onChange={(l) => setLang(l === 'English' ? 'en' : 'km')} />
      </Section>
      <Password />
      <SignOut />
    </GlassPage>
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
