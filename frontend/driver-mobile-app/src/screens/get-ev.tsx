// The two ways to get an EV, each a page with its own steps.
// Loan: which EV, what to pay first, which bank, apply. Rent: which EV, which plan, ask the maker.
// The last step of each is the page of that loan or offer (screens/loans).
import { useLocalSearchParams } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Logo } from '@/components/logo'
import { BigButton, Chip, GREEN, GlassTabs, Group, LangToggle, Row, Screen } from '@/components/page'
import { Road } from '@/components/road'
import { Text } from '@/components/text'
import { KIND_LABEL, makerDaily, rankPackages, usd, usd2, type Model } from '@/data/loans'
import { nav as go } from '@/demo/store'
import { useT } from '@/lib/i18n'
import { nav, wayOf, type Way } from '@/lib/nav'
import { useCheckedView, useDriver } from '@/lib/store'
import { PLAN_TITLE, PackageCard, PlanCard, RequestTracker, currentOf, inProgress } from '@/screens/loans'

const TITLE: Record<Way, string> = { loan: 'EV loan', rent: 'Rent an EV' }

type Params = { step?: string; model?: string; cash?: string }

/** The EVs a driver can get this way, and the one they picked. */
function useEvs(way: Way) {
  const { kind: liked, setKind, modelId, setModelId } = useDriver()
  const { models, products, offers } = useCheckedView()
  const can = models.filter((m) => (way === 'loan' ? products.some((p) => p.kinds.includes(m.kind)) : offers.some((o) => o.modelId === m.id && (o.rent || o.rtb))))
  const kinds = (['tuk-tuk', 'moto', 'car'] as const).filter((k) => can.some((m) => m.kind === k))
  const kind = kinds.includes(liked) ? liked : kinds[0]
  const ofKind = can.filter((m) => m.kind === kind)
  return { can, kinds, kind, setKind, ofKind, picked: ofKind.find((m) => m.id === modelId) ?? ofKind[0], setModelId }
}

/** One thing to choose from a list, with what it costs on the right. */
function Choice({ title, sub, right, small, on, onPress }: { title: string; sub: string; right?: string; small?: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      className="min-h-[72px] flex-row items-center gap-3 rounded-2xl px-4 py-3 active:opacity-80"
      style={{ backgroundColor: on ? '#E8F6EE' : '#fff', borderWidth: 2, borderColor: on ? GREEN : '#DDE5DF' }}
    >
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: on ? 7 : 2, borderColor: on ? GREEN : '#9AA1AA', backgroundColor: '#fff' }} />
      <View className="flex-1">
        <Text weight="bold">{title}</Text>
        <Text className="text-sm text-muted">{sub}</Text>
      </View>
      {right && (
        <View className="items-end">
          <Text weight="bold">{right}</Text>
          {small && <Text className="text-xs text-muted">{small}</Text>}
        </View>
      )}
    </Pressable>
  )
}

/** Step 1 of both ways. Above it: the request the driver has, if any. */
function PickEv({ way, title, priceOf }: { way: Way; title: string; priceOf: (m: Model) => [amount: string, unit?: string] }) {
  const { t } = useT()
  const { requests } = useCheckedView()
  const { can, kinds, kind, setKind, ofKind, picked, setModelId } = useEvs(way)
  const mine = currentOf(requests)
  const waiting = inProgress(mine) ? mine! : null
  // The newest request, and an EV the driver already has while they ask for another one
  const here = requests.filter((r) => wayOf(r.plan) === way && (r === mine || r.repayment))
  const other: Way = way === 'loan' ? 'rent' : 'loan'

  // One request at a time: until there is an answer, this page is about that request
  const choosing = !waiting || wayOf(waiting.plan) !== way
  return (
    <Screen
      title={TITLE[way]}
      onBack={nav.back}
      right={<LangToggle />}
      footer={choosing && picked && <BigButton label={t('Next with {ev}', { ev: picked.name })} onPress={() => nav.evStep(way, { step: '2', model: picked.id })} />}
    >
      {here.map((r) => (
        <RequestTracker key={r.id} r={r} />
      ))}
      {choosing && (
        <>
          <Road way={way} at={0} title={title} first={!here.length} />
          {waiting && (
            <Group>
              <Row icon="bank" title={t('You already asked {p}', { p: waiting.partner })} sub="You can look here, but only one request at a time." onPress={() => nav.request(wayOf(waiting.plan))} />
            </Group>
          )}
          {!can.length && (
            <View className="gap-3">
              <Text>{way === 'loan' ? 'No bank has an EV loan now. You can rent one instead.' : 'No EV maker rents out an EV now. You can get a loan instead.'}</Text>
              <BigButton outline label={TITLE[other]} onPress={() => nav.ev(other)} />
            </View>
          )}
          {kinds.length > 1 && <GlassTabs items={kinds.map((k) => t(KIND_LABEL[k]))} value={t(KIND_LABEL[kind])} onChange={(l) => setKind(kinds.find((k) => t(KIND_LABEL[k]) === l)!)} />}
          {ofKind.map((m) => {
            const [amount, unit] = priceOf(m)
            return <Choice key={m.id} title={m.name} sub={specs(m)} right={amount} small={unit} on={m.id === picked.id} onPress={() => setModelId(m.id)} />
          })}
          <Pressable accessibilityRole="button" onPress={() => go.apply(way)} className="min-h-12 items-center justify-center active:opacity-60">
            <Text weight="semibold" className="text-primary">
              {way === 'loan' ? 'Other lenders to ask' : 'Other companies to ask'}
            </Text>
          </Pressable>
        </>
      )}
    </Screen>
  )
}
const specs = (m: Model) => [m.maker, m.range && `${m.range} km`, m.battery && `${m.battery} kWh`].filter(Boolean).join(' · ')

/** A later step: the road, then what to choose. */
function StepPage({ way, at, title, text, footer, children }: { way: Way; at: number; title: string; text?: string; footer?: ReactNode; children: ReactNode }) {
  return (
    <Screen title={TITLE[way]} onBack={nav.back} right={<LangToggle />} footer={footer}>
      <Road way={way} at={at} title={title} text={text} />
      {children}
    </Screen>
  )
}

/* ---------- Loan ---------- */
export function LoanFlow() {
  const { step, model: id, cash } = useLocalSearchParams<Params>()
  const { models } = useCheckedView()
  const model = models.find((m) => m.id === id)
  if (model && step === '2') return <PayFirst model={model} />
  if (model && step === '3') return <PickBank model={model} cash={cash ? Number(cash) : null} />
  return <PickEv way="loan" title="Which EV do you want to buy?" priceOf={(m) => [usd(m.price)]} />
}

// null: the driver can pay whatever the bank asks
const CASH = [0, 500, 1000, null]

/** Step 2: what the driver can pay before pickup, and what each answer gets them. */
function PayFirst({ model }: { model: Model }) {
  const { t } = useT()
  const { products, record } = useCheckedView()
  const [cash, setCash] = useState<number | null>(null)
  return (
    <StepPage
      way="loan"
      at={1}
      title="How much can you pay first?"
      text={`${model.name} · ${usd(model.price)}`}
      footer={<BigButton label="See the banks" onPress={() => nav.evStep('loan', { step: '3', model: model.id, ...(cash === null ? {} : { cash: String(cash) }) })} />}
    >
      {CASH.map((c) => {
        const { fit } = rankPackages(products, model, c, record)
        return (
          <Choice
            key={String(c)}
            title={c === null ? t('Whatever the bank asks') : c === 0 ? t('Nothing') : t('Up to {amt}', { amt: usd(c) })}
            sub={fit.length === 0 ? t('No loan fits you yet') : fit.length === 1 ? t('1 loan fits you') : t('{n} loans fit you', { n: fit.length })}
            right={fit.length ? usd2(Math.min(...fit.map((k) => k.low))) : undefined}
            small={t('a day')}
            on={cash === c}
            onPress={() => setCash(c)}
          />
        )
      })}
    </StepPage>
  )
}

/** Step 3: the 3 loans that fit this driver best, then the rest. */
function PickBank({ model, cash }: { model: Model; cash: number | null }) {
  const { products, record } = useCheckedView()
  const { t } = useT()
  const [more, setMore] = useState(false)
  const { fit, other } = rankPackages(products, model, cash, record)
  const hidden = fit.length > 3 || (fit.length > 0 && other.length > 0)
  const all = more || !hidden
  return (
    <StepPage way="loan" at={2} title={fit.length ? 'Which bank?' : 'No loan fits you yet'} text={fit.length ? `${model.name} · ${cash === null ? usd(model.price) : t('Pay first up to {amt}', { amt: usd(cash) })}` : t('See below what each bank asks for. You can also rent first.')}>
      {!fit.length && <BigButton outline label="Rent an EV" onPress={() => nav.ev('rent')} />}
      {fit.slice(0, 3).map((k, i) => (
        <PackageCard key={k.product.id} k={k} rank={i + 1} />
      ))}
      {hidden && <BigButton outline label={more ? t('Show less') : t('See all {n} loans', { n: fit.length + other.length })} onPress={() => setMore(!more)} />}
      {all && fit.slice(3).map((k) => <PackageCard key={k.product.id} k={k} />)}
      {all && other.length > 0 && <Text weight="bold">You cannot get these yet</Text>}
      {all && other.map((k) => <PackageCard key={k.product.id} k={k} />)}
    </StepPage>
  )
}

/* ---------- Rent ---------- */
export function RentFlow() {
  const { step, model: id } = useLocalSearchParams<Params>()
  const { t } = useT()
  const { models, offers } = useCheckedView()
  const model = models.find((m) => m.id === id)
  const offerOf = (m: Model) => offers.find((o) => o.modelId === m.id && (o.rent || o.rtb))
  if (step === '2' && model && offerOf(model)) return <PickPlan model={model} />
  return (
    <PickEv
      way="rent"
      title="Which EV do you want to rent?"
      priceOf={(m) => {
        const o = offerOf(m)!
        return [usd2(makerDaily(o, o.rent ? 'rent' : 'rtb')), t('a day')]
      }}
    />
  )
}

/** Step 2: give the EV back one day, or keep it. */
function PickPlan({ model }: { model: Model }) {
  const { t } = useT()
  const { offers } = useCheckedView()
  const o = offers.find((x) => x.modelId === model.id && (x.rent || x.rtb))!
  const plans = (['rent', 'rtb'] as const).filter((p) => (p === 'rent' ? o.rent : o.rtb))
  return (
    <StepPage way="rent" at={1} title={plans.length > 1 ? 'Give it back, or keep it?' : PLAN_TITLE[plans[0]]}>
      <View className="flex-row items-center gap-3">
        <Logo id={o.makerId} name={o.maker} size={44} />
        <View className="flex-1">
          <Text weight="bold" className="text-lg">
            {model.name}
          </Text>
          <Text className="text-sm text-muted">{o.maker}</Text>
        </View>
      </View>
      {plans.map((p) => (
        <PlanCard key={p} plan={p} o={o} onPress={() => nav.makerOffer(o.id, p)} />
      ))}
      <View className="flex-row flex-wrap gap-1.5">
        {o.trialDays > 0 && <Chip label={t('{n} days free trial', { n: o.trialDays })} />}
        <Chip label={o.deposit ? t('{amt} deposit', { amt: usd(o.deposit) }) : t('No deposit')} />
      </View>
    </StepPage>
  )
}
