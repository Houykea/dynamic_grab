import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { BatteryFund } from '@/components/battery-fund'
import { Screen } from '@/components/screen'
import { Pill, Progress, Sheet, Success } from '@/components/ui/bits'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Text } from '@/components/ui/text'
import {
  BANK_RATE,
  DOWN_PERCENTS,
  EV_PRICE_USD,
  HUBS,
  LOAN_YEARS,
  PICK_DAYS,
  PLANS,
  MIN_WALLET,
  PLAN_MODELS,
  STEPS,
  SUPPLIER_RATE,
  TRADE_PERCENT,
  TRADE_YEARS,
  dailyRiel,
  dailyUsd,
  needsCall,
  stepIndex,
  totalDays,
  type Condition,
  type Journey,
  type Way,
} from '@/data/plans'
import { DAILY_REWARD } from '@/data/ev'
import { riel } from '@/data/types'
import { useT } from '@/lib/i18n'
import { nav, useDriver } from '@/lib/store'
import { cn } from '@/lib/utils'

type Line = [name: string, value: string]

/** Only what to do now and what comes next, so no one has to teach it. */
function Steps({ way, at }: { way: Way; at: number }) {
  const { t } = useT()
  const [all, setAll] = useState(false)
  const steps = STEPS[way]
  const now = steps[at]
  const toggle = (
    <Pressable accessibilityRole="button" onPress={() => setAll(!all)} className="min-h-11 justify-center">
      <Text weight="semibold" className="text-primary">
        {all ? 'Show less' : 'See all steps'}
      </Text>
    </Pressable>
  )

  if (!all)
    return (
      <Card className="gap-2">
        <Text className="text-sm text-muted">{now ? t('Step {n} of {total}', { n: at + 1, total: steps.length }) : 'All steps done'}</Text>
        {now && (
          <>
            <Text weight="bold" className="text-xl">
              {now[0]}
            </Text>
            <Text className="text-muted">{now[1]}</Text>
          </>
        )}
        <Progress value={at} max={steps.length} />
        {steps[at + 1] && <Text className="text-sm text-muted">{t('Next: {step}', { step: t(steps[at + 1][0]) })}</Text>}
        {toggle}
      </Card>
    )

  return (
    <Card className="gap-3">
      {steps.map(([title, sub], i) => (
        <View key={title} className="flex-row items-center gap-3">
          <View className={cn('h-8 w-8 items-center justify-center rounded-full', i < at ? 'bg-primary' : i === at ? 'border-2 border-primary bg-primary-soft' : 'bg-surface')}>
            <Text weight="bold" className={cn('text-sm', i < at ? 'text-white' : i === at ? 'text-primary' : 'text-muted')}>
              {i < at ? '✓' : String(i + 1)}
            </Text>
          </View>
          <View className="flex-1">
            <Text weight={i === at ? 'bold' : 'regular'} className={i > at ? 'text-muted' : ''}>
              {title}
            </Text>
            {i === at && <Text className="text-sm text-muted">{sub}</Text>}
          </View>
        </View>
      ))}
      {toggle}
    </Card>
  )
}

function Points({ title, items }: { title: string; items: string[] }) {
  return (
    <Card className="gap-2">
      <Text weight="bold">{title}</Text>
      {items.map((x) => (
        <View key={x} className="flex-row gap-2">
          <Text className="text-primary">✓</Text>
          <Text className="flex-1">{x}</Text>
        </View>
      ))}
    </Card>
  )
}

function Choices<V extends string | number>({ title, items, value, onChange, label }: { title: string; items: V[]; value?: V; onChange: (v: V) => void; label?: (v: V) => string }) {
  return (
    <View className="gap-2">
      <Text className="text-sm text-muted">{title}</Text>
      {items.map((i) => (
        <Pressable
          key={i}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === i }}
          onPress={() => onChange(i)}
          className={cn('min-h-12 justify-center rounded-2xl border px-4', value === i ? 'border-primary bg-primary-soft' : 'border-line')}
        >
          <Text weight={value === i ? 'semibold' : 'regular'}>{label ? label(i) : String(i)}</Text>
        </Pressable>
      ))}
    </View>
  )
}

function Agree({ text, on, onChange }: { text: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => onChange(!on)} className="min-h-12 flex-row items-center gap-3">
      <View className={cn('h-7 w-7 items-center justify-center rounded-lg border-2', on ? 'border-primary bg-primary' : 'border-line')}>
        {on && (
          <Text weight="bold" className="text-white">
            ✓
          </Text>
        )}
      </View>
      <Text className="flex-1">{text}</Text>
    </Pressable>
  )
}

function Lines({ lines }: { lines: Line[] }) {
  return (
    <Card className="gap-3">
      {lines.map(([name, value]) => (
        <View key={name} className="flex-row justify-between gap-3">
          <Text className="flex-1 text-muted">{name}</Text>
          <Text weight="semibold" className="flex-1 text-right">
            {value}
          </Text>
        </View>
      ))}
    </Card>
  )
}

function Waiting({ title, note }: { title: string; note: string }) {
  return (
    <Card className="gap-2 bg-primary-soft">
      <Text weight="bold" className="text-lg">
        {title}
      </Text>
      <Text className="text-muted">{note}</Text>
    </Card>
  )
}

const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`

/** What the driver reads before signing, and can open again while paying. */
function Agreement({ j }: { j: Journey }) {
  const { t } = useT()
  const own = j.way === 'own'
  const price = EV_PRICE_USD[j.model!]
  const percent = own ? TRADE_PERCENT[j.condition!] : j.down!
  const years = own ? TRADE_YEARS : j.years!
  const rate = (own ? SUPPLIER_RATE : BANK_RATE) * 100
  const daily = dailyUsd(j)
  const terms = [
    own ? 'The EV supplier or fleet owns the EV until your last payment.' : 'The EV is registered in your name. The bank holds the loan until your last payment.',
    'The daily payment comes from your digital fares first, then your Credit Wallet.',
    t('Below {min} in your Credit Wallet, you get no bookings until you top up.', { min: riel(MIN_WALLET) }),
    'If you cannot pay, the amount carries over. After 3 days Grab calls you to agree a new plan.',
    'Only if no new plan is agreed or kept can the EV be taken back.',
    own ? 'If the EV is taken back, your old tuk-tuk value and your payments are not refunded.' : 'If the EV is taken back, your down payment and your payments are not refunded.',
  ]
  return (
    <Card className="gap-3">
      <Text weight="bold" className="text-lg">
        Your agreement
      </Text>
      {(
        [
          ['Your EV', `${j.model} · ${usd(price)}`],
          own ? ['Your old tuk-tuk', `${t(j.condition!)} · ${percent}% · ${usd((price * percent) / 100)}`] : ['Down payment', `${percent}% · ${usd((price * percent) / 100)}`],
          ['Left to pay', usd(price * (1 - percent / 100))],
          ['Interest a year', `${rate}%`],
          ['Daily payment', `$${daily.toFixed(2)}`],
          ['Yours after', t('{n} years', { n: years })],
          ['Total daily payments', usd(daily * years * 365)],
        ] as Line[]
      ).map(([name, value]) => (
        <View key={name} className="flex-row justify-between gap-3">
          <Text className="flex-1 text-muted">{name}</Text>
          <Text weight="semibold" className="flex-1 text-right">
            {value}
          </Text>
        </View>
      ))}
      {terms.map((x) => (
        <View key={x} className="flex-row gap-2">
          <Text className="text-muted">•</Text>
          <Text className="flex-1 text-sm">{x}</Text>
        </View>
      ))}
    </Card>
  )
}

/** Stands in for what the hub or bank does; there is no backend. */
const Demo = ({ label, onPress }: { label: string; onPress: () => void }) => <Button variant="outline" label={label} onPress={onPress} />

/** One screen per offer: shows the six steps and whatever the driver does next. */
export function Apply() {
  const { id } = useLocalSearchParams<{ id: Way }>()
  const way: Way = id ?? 'rent'
  const { journey, application } = useDriver()
  // A renter can apply to own while still renting. That is the only switch.
  const switching = way !== 'rent' && journey?.way === 'rent' && journey.stage === 'driving'
  const plan = switching ? application : journey
  const j = plan?.way === way ? plan : null
  // One plan at a time: still paying on another plan, or already applying for one
  const other = plan && plan.way !== way && (switching || plan.stage === 'driving') ? plan : null
  const owing = switching && !!journey.owed

  return (
    <Screen title={PLANS[way][0]} back>
      {other ? (
        <>
          <Waiting title={switching ? 'You already applied for another plan' : 'You already have an EV plan'} note={PLANS[other.way][0]} />
          <Button label="View my plan" onPress={() => nav.apply(other.way)} />
        </>
      ) : owing ? (
        <>
          <Waiting title="Pay what you owe first" note="You can apply to own once your rent is paid up." />
          <Button label="View my plan" onPress={() => nav.apply('rent')} />
        </>
      ) : (
        <>
          {switching && <Waiting title="You keep renting while you apply" note="If you are not approved, nothing changes." />}
          <Steps way={way} at={stepIndex(way, j?.stage)} />
          {!j ? <Start way={way} switching={switching} /> : j.stage === 'driving' || j.stage === 'owned' ? <Running j={j} /> : <Next key={j.stage} j={j} switching={switching} />}
          <Text className="text-center text-xs text-muted">Sample numbers for the prototype.</Text>
        </>
      )}
    </Screen>
  )
}

/* ---------- The first thing the driver does ---------- */
function Start({ way, switching }: { way: Way; switching: boolean }) {
  const { setJourney: setPlan, setApplication, tuktukPaidOff, payOffTuktuk } = useDriver()
  const setJourney = switching ? setApplication : setPlan
  const [model, setModel] = useState<string>()
  const [hub, setHub] = useState<string>()
  const [day, setDay] = useState<string>()
  const [ok, setOk] = useState(false)

  if (way === 'own' && !tuktukPaidOff)
    return (
      <>
        <Waiting title="You can't trade in yet" note="Only a tuk-tuk you fully own can be traded in. Yours has 18 months left on its loan." />
        {!switching && <Button label="Rent an EV instead" onPress={() => nav.apply('rent')} />}
        <Demo label="Demo · my tuk-tuk is paid off" onPress={payOffTuktuk} />
      </>
    )

  if (way === 'loan')
    return (
      <>
        <Points
          title="Why apply through Grab"
          items={['Your Grab trip history helps the bank judge you', 'You pay daily from your fares, with no trips to the bank', 'Apply, sign and follow your payments in one app']}
        />
        <Waiting title="Share earnings" note="The bank partner sees your last 6 months of Grab earnings and rating, to set your rate." />
        <Agree text="I agree to share them with the bank partner" on={ok} onChange={setOk} />
        <Button label="Share and get my rate" disabled={!ok} onPress={() => setJourney({ way, stage: 'shared', daysPaid: 0 })} />
      </>
    )

  return (
    <>
      {way === 'rent' && <Choices title="Pick your EV" items={PLAN_MODELS} value={model} onChange={setModel} />}
      <Choices title={way === 'rent' ? 'Pickup hub' : 'Hub for the free value check'} items={HUBS} value={hub} onChange={setHub} />
      <Choices title="Choose a day" items={PICK_DAYS} value={day} onChange={setDay} />
      <Button
        label={way === 'rent' ? 'Book pick-up' : 'Book value check'}
        disabled={!hub || !day || (way === 'rent' && !model)}
        onPress={() => setJourney({ way, stage: 'booked', daysPaid: 0, model, hub, day })}
      />
    </>
  )
}

/* ---------- Waiting on the hub or bank, then signing and collecting ---------- */
function Next({ j, switching }: { j: Journey; switching: boolean }) {
  const { t } = useT()
  const { setJourney: setPlan, setApplication, collectEV } = useDriver()
  const setJourney = switching ? setApplication : setPlan
  const [model, setModel] = useState<string>()
  const [down, setDown] = useState<number>()
  const [years, setYears] = useState<number>()
  const [ok, setOk] = useState(false)
  const to = (patch: Partial<Journey>) => setJourney({ ...j, ...patch })
  const booking: Line[] = j.hub ? [['Pickup hub', j.hub], ['Day', j.day!]] : []
  const cancel = <Button variant="outline" label="Cancel my application" onPress={() => setJourney(null)} />

  // traded (own) or signed (loan): the EV is ready
  if (j.stage === 'traded' || j.stage === 'signed')
    return (
      <>
        <Waiting title="Your EV is ready" note={j.way === 'own' ? 'Collect it at the hub. Your warranty starts today.' : 'Collect it. It is registered in your name.'} />
        {switching && <Text className="text-center text-muted">Return the rented EV on the same visit. Rent stops that day.</Text>}
        <Lines lines={[['Your EV', j.model!], ['Daily payment', `$${dailyUsd(j).toFixed(2)}`]]} />
        <Demo label="Demo · I collected my EV" onPress={() => collectEV(j.model!)} />
      </>
    )

  if (j.way === 'rent')
    return (
      <>
        <Waiting title="Pick-up booked" note="Bring your ID and driving licence to the hub." />
        <Lines lines={[['Your EV', j.model!], ...booking, ['Deposit', '$0'], ['Daily payment', '$5.00']]} />
        <Demo label="Demo · I picked up the EV" onPress={() => collectEV(j.model!)} />
        {cancel}
      </>
    )

  if (j.stage === 'booked')
    return (
      <>
        <Waiting title="Value check booked" note="Drive your tuk-tuk to the hub with its ownership papers. The check is free." />
        <Lines lines={booking} />
        {(Object.keys(TRADE_PERCENT) as Condition[]).map((c) => (
          <Demo key={c} label={`Demo · hub says: ${c}`} onPress={() => to({ stage: 'valued', condition: c })} />
        ))}
        {cancel}
      </>
    )

  if (j.stage === 'valued')
    return (
      <>
        <Waiting title={t('Condition: {c}', { c: t(j.condition!) })} note={t('Your old tuk-tuk counts for {p}% of the new EV price.', { p: TRADE_PERCENT[j.condition!] })} />
        <Choices title="Pick your EV" items={PLAN_MODELS} value={model} onChange={setModel} label={(m) => `${m} · $${EV_PRICE_USD[m].toLocaleString('en-US')}`} />
        {model && <Agreement j={{ ...j, model }} />}
        <Agree text="I have read the agreement and I give my old tuk-tuk in trade" on={ok} onChange={setOk} />
        <Button label="Trade in and sign" disabled={!model || !ok} onPress={() => to({ stage: 'traded', model })} />
        {cancel}
      </>
    )

  if (j.stage === 'shared')
    return (
      <>
        <Waiting title="The bank is checking" note="Your rate will arrive in the Inbox." />
        <Demo label="Demo · bank sends my rate" onPress={() => to({ stage: 'offered' })} />
        {cancel}
      </>
    )

  const complete = !!model && down !== undefined && !!years
  return (
    <>
      <Waiting title={t('Your rate: {rate}% a year', { rate: BANK_RATE * 100 })} note="Pick EV with the bank" />
      <Choices title="Pick your EV" items={PLAN_MODELS} value={model} onChange={setModel} label={(m) => `${m} · $${EV_PRICE_USD[m].toLocaleString('en-US')}`} />
      <Choices title="Down payment" items={DOWN_PERCENTS} value={down} onChange={setDown} label={(p) => `${p}%`} />
      <Choices title="Loan length" items={LOAN_YEARS} value={years} onChange={setYears} label={(n) => t('{n} years', { n })} />
      {complete && <Agreement j={{ ...j, model, down, years }} />}
      <Agree text="I agree to the loan and to daily repayment from my earnings" on={ok} onChange={setOk} />
      <Button label="Sign the loan" disabled={!complete || !ok} onPress={() => to({ stage: 'signed', model, down, years })} />
      {cancel}
    </>
  )
}

/* ---------- Has the EV: daily payment, then the end of the plan ---------- */
function Running({ j }: { j: Journey }) {
  const { t } = useT()
  const { wallets, canBook, application, payDaily, finishPayments, returnEV, discount } = useDriver()
  const [ask, setAsk] = useState(false)
  const [read, setRead] = useState(false)
  const amount = dailyRiel(j)
  const total = totalDays(j)
  const short = wallets.cash + wallets.credit < amount + (j.owed ?? 0)

  if (j.stage === 'owned')
    return (
      <>
        <View className="items-center gap-2">
          <Success big />
          <Text weight="bold" className="text-center text-xl">
            The EV is yours
          </Text>
          <Text className="text-center text-muted">{t('No more daily payment. You keep {amt} more every day.', { amt: riel(amount) })}</Text>
        </View>
        <Points
          title="What you still get with Grab"
          items={['Ride bookings, as before', t('{p}% off at Charge+ stations', { p: discount }), t('Daily reward: {amt}', { amt: riel(DAILY_REWARD) }), t('{amt} for each friend you invite', { amt: riel(40000) })]}
        />
        <BatteryFund />
        <Button label="Find a station" onPress={() => nav.offer('charge')} />
        <Button variant="outline" label="Invite friends" onPress={() => nav.push('invite')} />
      </>
    )

  return (
    <>
      <Card className="gap-2">
        <View className="flex-row items-center justify-between gap-2">
          <Text weight="bold" className="flex-1 text-2xl text-primary">
            {riel(amount)}
          </Text>
          <Pill label="Every day" />
        </View>
        <Text className="text-muted">{`$${dailyUsd(j).toFixed(2)} · ${t('digital fares first, then Credit Wallet')}`}</Text>
        <Text>{`${t('Cash balance')}: ${riel(wallets.cash)}`}</Text>
        <Text>{`${t('Credit balance')}: ${riel(wallets.credit)}`}</Text>
        {total > 0 && <Progress value={j.daysPaid} max={total} />}
        <Text className="text-sm text-muted">{total > 0 ? t('{done} of {total} days paid', { done: j.daysPaid, total }) : t('{done} days paid', { done: j.daysPaid })}</Text>
      </Card>
      {j.way === 'rent' && <Text className="text-center text-muted">Charging and service included</Text>}
      {!!j.owed && (
        <Card className="gap-1 border-danger">
          <Text weight="bold" className="text-danger">{`${t('You owe')} ${riel(j.owed)}`}</Text>
          <Text className="text-sm text-muted">It will be taken from your next digital fares or top-up.</Text>
          {needsCall(j) && <Text weight="semibold">Unpaid for more than 3 days. Grab will call you.</Text>}
        </Card>
      )}
      {short && !j.owed && <Text className="text-center text-muted">Not enough in your wallets. The rest carries over.</Text>}
      {!canBook && (
        <Card className="gap-2 border-danger">
          <Text weight="bold" className="text-danger">{t('Top up {amt} to get bookings', { amt: riel(MIN_WALLET - wallets.credit) })}</Text>
          <Button label="Top up" onPress={() => nav.push('credit')} />
        </Card>
      )}
      {j.way !== 'rent' && <Button variant="outline" label={read ? 'Hide my agreement' : 'View my agreement'} onPress={() => setRead(!read)} />}
      {read && <Agreement j={j} />}
      <Demo label="Demo · take today's payment" onPress={payDaily} />
      {total > 0 && <Demo label="Demo · skip to the last payment" onPress={finishPayments} />}
      {j.way === 'rent' && (
        <>
          {!!j.owed && <Text className="text-center text-sm text-muted">Pay what you owe before you return or own the EV.</Text>}
          <Text weight="bold">Ready to own?</Text>
          {application ? (
            <Button label="View my application" onPress={() => nav.apply(application.way)} />
          ) : (
            <>
              <Button label="Apply for Trade-in" disabled={!!j.owed} onPress={() => nav.apply('own')} />
              <Button label="Apply for Smart Loan" disabled={!!j.owed} onPress={() => nav.apply('loan')} />
            </>
          )}
          <Button variant="outline" label="Return the EV" disabled={!!j.owed} onPress={() => setAsk(true)} />
        </>
      )}
      {ask && (
        <Sheet onClose={() => setAsk(false)}>
          <Text weight="bold" className="text-lg">
            Return the EV?
          </Text>
          <Text className="text-muted">Daily payments stop and you drive your LPG tuk-tuk again.</Text>
          <Button
            variant="danger"
            label="Return the EV"
            onPress={() => {
              setAsk(false)
              returnEV()
            }}
          />
          <Button variant="outline" label="Cancel" onPress={() => setAsk(false)} />
        </Sheet>
      )}
    </>
  )
}
