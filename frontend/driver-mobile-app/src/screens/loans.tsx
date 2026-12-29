// The driver's request, the cards for loans and rentals, and the page of each one. The steps before it are in get-ev.
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Glass } from '@/components/glass'
import { Icon } from '@/components/icon'
import { Logo } from '@/components/logo'
import { BigButton, Chip, Confirm, Fact, GREEN, LangToggle, Problem, RED, Screen, Section, StatRow } from '@/components/page'
import { Road } from '@/components/road'
import { Text } from '@/components/text'
import { docOf, makerDaily, monthsFor, packageOf, rankPackages, rateText, tenorRule, usd, usd2, type MakerPlan, type Model, type Offer, type Package, type TenorRule } from '@/data/loans'
import { currentOf, inProgress } from '@/data/requests'
import type { Repayment, Request, Stage } from '@/lib/api'
import { useT } from '@/lib/i18n'
import { nav, type Way } from '@/lib/nav'
import { useDriver, useCheckedView } from '@/lib/store'
import { cn } from '@/lib/utils'
import { useSend } from '@/screens/auth'
import { EarningsReport, LenderSays, Requirements, VisitBank } from '@/screens/loan-request'

const dailyText = (k: Package) => (k.high.toFixed(2) === k.low.toFixed(2) ? usd2(k.low) : `${usd2(k.low)}–${usd2(k.high)}`)

export function PackageCard({ k, rank }: { k: Package; rank?: number }) {
  const { t } = useT()
  const off = k.fails.length > 0
  const best = rank === 1
  return (
    <Pressable accessibilityRole="button" onPress={() => nav.loan(k.product.id, k.model.id, k.term)} className="active:opacity-80">
      <Glass tint={best} strong={best} style={[{ padding: 16, gap: 12 }, best && { borderColor: 'rgba(11, 122, 69, 0.45)', borderWidth: 1.5 }, off && { opacity: 0.72 }]}>
        <View className="flex-row items-center gap-3">
          <Logo id={k.product.bankId} name={k.product.bank} />
          <View className="flex-1">
            <Text weight="bold" className="text-lg" numberOfLines={2}>
              {k.product.name}
            </Text>
            <Text className="text-sm text-muted">{`${k.product.bank} · ${rateText(k.product)} ${t('a year')}`}</Text>
          </View>
          <Icon name="chevron" size={20} color={GREEN} />
        </View>
        <View className="flex-row flex-wrap items-center justify-between gap-x-2">
          <View className="flex-row items-baseline gap-1.5">
            <Text weight="bold" className="text-4xl" style={{ color: off ? '#17261d' : GREEN }}>
              {usd2(k.low)}
            </Text>
            <Text className="text-muted">{t('a day')}</Text>
          </View>
          {rank && (
            <View className={cn('rounded-full px-3 py-1', best ? 'bg-primary' : 'bg-white')}>
              <Text weight="bold" className={cn('text-xs', best ? 'text-white' : 'text-ink')}>
                {best ? t('★ Best fit') : `#${rank}`}
              </Text>
            </View>
          )}
        </View>
        <StatRow
          items={[
            [t('Pay first'), usd(k.down)],
            [t('Loan'), usd(k.loan)],
            [t('Months'), String(k.term)],
          ]}
        />
        {off ? (
          <Text className="text-sm text-reward">{`${k.fails.map(([f, vars]) => t(f, vars)).join(' · ')}`}</Text>
        ) : (
          k.why.length > 0 && (
            <View className="flex-row flex-wrap gap-1.5">
              {k.why.map((w) => (
                <Chip key={w} label={t(w)} />
              ))}
            </View>
          )
        )}
      </Glass>
    </Pressable>
  )
}

// Where the request is, step by step. The bank or the maker moves it along in the partner portal.
export const PLAN_TITLE: Record<Request['plan'], string> = { loan: 'EV loan', rent: 'Rent', rtb: 'Rent to buy' }

/** The steps a driver sees for their path. */
type Step = { label: string; stages: Stage[] }
function stepsOf(plan: Request['plan']): Step[] {
  const steps: Step[] = [
    { label: 'Sent', stages: [] },
    { label: plan === 'loan' ? 'Bank checks' : 'EV maker checks', stages: ['bank_review', 'maker_review'] },
  ]
  // each step lists the stages that wait for it: once approved, the next thing to happen is the EV getting ready
  steps.push({ label: 'Approved', stages: [] }, { label: 'EV ready', stages: ['ordered', 'prep'] }, { label: 'Picked up', stages: ['ready'] })
  return steps
}

export const SAY: Record<Stage, string> = {
  bank_review: '{p} is checking your request.',
  maker_review: '{p} is checking your request.',
  declined: '{p} said no this time.',
  ordered: 'Approved! {maker} is getting your EV.',
  prep: 'Approved! {maker} is getting your EV ready.',
  ready: 'Your EV is ready. Pick it up at {maker}.',
  cancelled: 'The request was cancelled.',
  active: 'You have your EV. Drive safely!',
}

export { currentOf, inProgress }

/** `onWay`: opens the other tab, when this is on Try out EV. */
export function RequestTracker({ r, onWay = nav.ev }: { r: Request; onWay?: (way: Way) => void }) {
  const { products, models, record } = useCheckedView()
  const { cancel } = useDriver()
  const { busy, problem, send } = useSend()
  const { t, date } = useT()
  const bankPath = r.plan === 'loan'
  const model = models.find((m) => m.id === r.modelId)
  const steps = stepsOf(r.plan)
  const declined = r.stage === 'declined'
  // picked up: every step done
  const step = r.stage === 'active' ? steps.length : declined ? 1 : steps.findIndex((s) => s.stages.includes(r.stage))
  const { loan, offer } = r
  const reason = loan?.reason ?? offer?.reason
  // after a no from a bank: the best package from another bank
  const next = declined && bankPath && model ? rankPackages(products.filter((p) => p.bankId !== r.bankId), model, null, record).fit[0] : undefined
  const product = products.find((p) => p.id === r.productId)
  return (
    <Glass tint={!declined} strong style={{ padding: 16, gap: 12 }}>
      <View className="flex-row items-center gap-3">
        <Logo id={r.bankId ?? r.makerId} name={r.partner} size={44} />
        <View className="flex-1">
          <Text weight="bold" className="text-lg">
            {PLAN_TITLE[r.plan]}
          </Text>
          <Text className="text-sm text-muted">{`${r.partner} · ${r.model}`}</Text>
          <Text className="text-xs text-muted">{t('Sent {d}', { d: date(r.sentAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })}</Text>
        </View>
      </View>
      <View className="flex-row">
        {steps.map((s, i) => {
          const done = i < step
          const now = i === step
          const bad = declined && now
          const ring = bad ? RED : done || now ? GREEN : '#D5DAD7'
          const line = (on: boolean, hide: boolean) => <View style={{ flex: 1, height: 3, backgroundColor: hide ? 'transparent' : on ? GREEN : '#DDE5DF' }} />
          return (
            <View key={s.label} className="flex-1 items-center gap-1.5">
              <View className="w-full flex-row items-center">
                {line(i <= step, i === 0)}
                <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: ring, backgroundColor: done ? GREEN : bad ? RED : '#fff', alignItems: 'center', justifyContent: 'center' }}>
                  {done || bad ? (
                    <Text weight="bold" className="text-xs" style={{ color: '#fff' }}>
                      {bad ? '✕' : '✓'}
                    </Text>
                  ) : now ? (
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: GREEN }} />
                  ) : null}
                </View>
                {line(i < step, i === steps.length - 1)}
              </View>
              <Text numberOfLines={2} weight={now ? 'bold' : 'regular'} className="text-center text-[11px] leading-[14px] tracking-tighter" style={{ color: i <= step ? '#17261d' : '#9AA19D' }}>
                {t(s.label)}
              </Text>
            </View>
          )
        })}
      </View>
      <View className="rounded-2xl px-3 py-2.5" style={{ backgroundColor: declined ? '#FDECEA' : '#fff' }}>
        <Text weight="bold" className="text-lg" style={{ color: declined ? RED : GREEN }}>
          {t(SAY[r.stage], { p: r.partner, maker: r.maker })}
        </Text>
      </View>

      <SentByGrab r={r} />

      {!!r.photos && (
        <View className="flex-row items-center gap-3 rounded-2xl bg-white p-3">
          <Icon name="camera" size={20} color={GREEN} />
          <Text className="flex-1">{t('Photos of your papers: {n}', { n: r.photos })}</Text>
          <Text weight="semibold" className="text-primary">
            Added
          </Text>
        </View>
      )}

      {bankPath && product && model && loan && (r.stage === 'bank_review' || r.stage === 'ordered') && (
        <View className="gap-3 rounded-2xl bg-white p-3">
          <Text weight="bold">{t(r.stage === 'ordered' ? 'Now go to {p} to sign' : 'After {p} says yes, take these', { p: r.partner })}</Text>
          <VisitBank product={product} down={model.price - loan.amount} maker={r.maker} />
        </View>
      )}

      {!declined && loan?.rate != null && (
        <StatRow
          items={[
            [t('A day'), usd2(loan.daily)],
            [t('Interest'), `${loan.rate}%`],
            [t('Months'), String(loan.term)],
          ]}
        />
      )}
      {!declined && offer?.decided && (
        <StatRow
          items={[
            [t('A day'), usd2(offer.daily)],
            offer.months ? [t('Months'), String(offer.months)] : [t('Free trial'), t('{n} days', { n: offer.trialDays })],
          ]}
        />
      )}

      {!declined && r.stage !== 'active' && loan?.payoutDate && <Text className="text-sm text-muted">{t('The bank pays for your EV on {date}', { date: date(loan.payoutDate) })}</Text>}
      {r.handover && (
        <View className="rounded-2xl bg-white p-3">
          {r.handover.plate && <Fact name="Plate number" value={r.handover.plate} />}
          <Fact name="Picked up on" value={date(r.handover.date)} />
        </View>
      )}
      {r.repayment && <Payments r={r.repayment} partner={r.partner} />}
      {r.canCancel && (
        <View>
          <Confirm label="Cancel my request" question="Cancel this request?" text="You can choose another loan or rental after this." yes="Yes, cancel" busy={busy} onYes={() => send(() => cancel(r.id))} />
          {!!problem && <Problem text={problem} />}
        </View>
      )}

      {declined && (
        <View className="gap-2">
          {reason && <Text className="text-muted">{t('Reason: {r}', { r: reason })}</Text>}
          {next && <BigButton label={t('Try {bank}: {amt} a day', { bank: next.product.bank, amt: usd2(next.high) })} onPress={() => nav.loan(next.product.id, next.model.id, next.term)} />}
          <BigButton outline label={bankPath ? 'Try the EV maker' : 'Try a bank loan'} onPress={() => onWay(bankPath ? 'rent' : 'loan')} />
        </View>
      )}
    </Glass>
  )
}

/** The status page of one request. Opened from every place that names it. */
export function RequestStatus() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { requests } = useCheckedView()
  // Without an id: the request they have now
  const r = id ? requests.find((x) => x.id === id) : currentOf(requests)
  const gone = !r || r.stage === 'cancelled'
  return (
    <Screen title={r ? PLAN_TITLE[r.plan] : 'Try out EV'} onBack={nav.back} right={<LangToggle />}>
      {gone ? (
        <>
          <Text className="py-6 text-center text-muted">{r ? SAY.cancelled : 'This offer is not available now.'}</Text>
          <BigButton label="Try out EV" onPress={() => nav.ev('loan')} />
        </>
      ) : (
        <RequestTracker r={r} />
      )}
    </Screen>
  )
}

/** What the driver paid so far. The bank or maker enters each payment when it has the money. */
function Payments({ r, partner }: { r: Repayment; partner: string }) {
  const { t, date } = useT()
  const [open, setOpen] = useState(false)
  const done = r.left !== null && r.left <= 0
  const last = r.payments[0]
  return (
    <View className="gap-3 rounded-2xl bg-white p-3">
      <View className="flex-row items-center justify-between gap-3">
        <Text weight="bold">Your payments</Text>
        <Text weight="bold" className="text-sm" style={{ color: r.behind > 0 ? '#9A5B00' : GREEN }}>
          {done ? t('All paid') : r.behind > 0 ? t('{amt} to pay now', { amt: usd2(r.behind) }) : t('Up to date')}
        </Text>
      </View>
      {r.total !== null && (
        <View style={{ height: 8, borderRadius: 4, backgroundColor: '#DDE5DF', overflow: 'hidden' }}>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: GREEN, width: `${Math.min(100, (100 * r.paid) / r.total)}%` }} />
        </View>
      )}
      <StatRow items={[[t('Paid'), usd2(r.paid)], ...(r.left === null ? [] : [[t('Left to pay'), usd2(r.left)] as [string, string]])]} />
      <Text className="text-xs text-muted">{last ? t('{p} adds each payment here.', { p: partner }) : t('Pay {p}. They add each payment here.', { p: partner })}</Text>
      {(open ? r.payments : r.payments.slice(0, 3)).map((p) => (
        <Fact key={p.id} name={date(p.date)} value={usd2(p.amount)} />
      ))}
      {r.payments.length > 3 && (
        <Pressable accessibilityRole="button" onPress={() => setOpen(!open)} className="min-h-11 justify-center">
          <Text weight="semibold" className="text-primary">
            {open ? t('Show less') : t('See all {n} payments', { n: r.payments.length })}
          </Text>
        </Pressable>
      )}
    </View>
  )
}

/** The Grab record that went with the request: the driver can see exactly what the bank or maker got. */
function SentByGrab({ r }: { r: Request }) {
  const { t, date } = useT()
  const { record } = useCheckedView()
  const [open, setOpen] = useState(false)
  return (
    <View className="gap-2 rounded-2xl bg-white p-3">
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} className="min-h-12 flex-row items-center gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: '#E6F7EE' }}>
          <Icon name="list" size={20} color={GREEN} />
        </View>
        <View className="flex-1">
          <Text weight="bold">Grab earnings report</Text>
          <Text className="text-xs text-muted">{t('Sent to {p} on {date}', { p: r.partner, date: date(r.sentAt, { day: 'numeric', month: 'short' }) })}</Text>
        </View>
        <Text weight="semibold" className="text-primary">
          {open ? 'Hide' : 'View'}
        </Text>
      </Pressable>
      {open && (
        <View className="gap-1.5 border-t pt-2" style={{ borderColor: '#DDE5DF' }}>
          <EarningsReport record={record} />
          <Text className="pt-1 text-xs text-muted">{t('Only {p} can see it, because you said yes.', { p: r.partner })}</Text>
        </View>
      )}
    </View>
  )
}

/** One maker option: what it costs a day, in one line. */
export function PlanCard({ plan, o, onPress }: { plan: MakerPlan; o: Offer; onPress: () => void }) {
  const { t } = useT()
  const day = makerDaily(o, plan)
  const line = plan === 'rent' ? t('Give it back any time') : t('Yours after {n} months', { n: o.rtb!.months })
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <Glass style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View className="flex-1 gap-0.5">
          <Text weight="bold" className="text-lg">
            {t(PLAN_TITLE[plan])}
          </Text>
          <Text className="text-muted">{line}</Text>
        </View>
        <View className="items-end">
          <Text weight="bold" className="text-2xl text-primary">
            {usd2(day)}
          </Text>
          <Text className="text-xs text-muted">a day</Text>
        </View>
        <Icon name="chevron" size={20} color={GREEN} />
      </Glass>
    </Pressable>
  )
}

const specs = (m: Model) => [m.maker, m.range && `${m.range} km`, m.battery && `${m.battery} kWh`].filter(Boolean).join(' · ')

/** One number of months the bank allows, with what it costs. `off`: not for what this driver earns. Three fit next to each other, more go below. */
function MonthChoice({ k, on, off, onPress }: { k: Package; on: boolean; off: boolean; onPress: () => void }) {
  // The least a driver must earn for this length
  const needs = Math.min(...(k.product.rules.tenors ?? []).filter((r) => r.months.includes(k.term)).map((r) => r.from))
  const { t } = useT()
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on, disabled: off }}
      disabled={off}
      onPress={onPress}
      className="items-center justify-center active:opacity-80"
      style={{ opacity: off ? 0.45 : 1, flexGrow: 1, flexBasis: '30%', minHeight: 60, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 4, borderColor: on ? GREEN : '#DDE5DF', backgroundColor: on ? GREEN : '#fff' }}
    >
      <Text weight="semibold" style={{ fontSize: 15, lineHeight: 22, color: on ? '#fff' : '#17261d' }}>
        {t('{n} months', { n: k.term })}
      </Text>
      <Text numberOfLines={1} className="text-center" style={{ fontSize: 12, lineHeight: 18, color: on ? '#fff' : '#66756c' }}>{off ? t('Earn {amt}+', { amt: usd(needs) }) : `${usd2(k.low)} ${t('a day')}`}</Text>
    </Pressable>
  )
}

/** Which months go with which earnings, with the driver's own line marked. */
function TenorRules({ rules, months, mine, earns }: { rules: TenorRule[]; months: number[]; mine?: TenorRule; earns: number }) {
  const { t } = useT()
  const list = [...rules].sort((a, b) => b.from - a.from)
  return (
    <View className="gap-1 rounded-2xl p-3" style={{ backgroundColor: '#F5F8F5' }}>
      <Text weight="semibold">{t('Only short loans need higher earnings')}</Text>
      {list.map((r, i) => {
        const on = r === mine
        const l = r.months.filter((m) => months.includes(m)).join(', ')
        return (
          <View key={r.from} className="flex-row justify-between gap-3">
            <Text weight={on ? 'bold' : 'regular'} className={cn('flex-1 text-sm', on ? 'text-primary' : 'text-muted')}>
              {i === 0 ? t('{amt} or more a month', { amt: usd(r.from) }) : r.from ? t('{a} to {b} a month', { a: usd(r.from), b: usd(list[i - 1].from) }) : t('Under {amt} a month', { amt: usd(list[i - 1].from) })}
            </Text>
            <Text weight={on ? 'bold' : 'regular'} className={cn('text-sm', on ? 'text-primary' : 'text-muted')}>
              {l ? t('{l} months', { l }) : '–'}
            </Text>
          </View>
        )
      })}
      <Text className="pt-1 text-sm">{t('You earn about {amt} a month with Grab.', { amt: usd(earns) })}</Text>
    </View>
  )
}

/** Everything a driver should know before applying: cost per day, whether they qualify, documents and next steps. */
export function LoanDetail() {
  const { id, model: modelParam, term: termParam } = useLocalSearchParams<{ id: string; model: string; term: string }>()
  const { t } = useT()
  const { products, models, requests, record } = useCheckedView()
  const product = products.find((p) => p.id === id)
  const model = models.find((m) => m.id === modelParam && product?.kinds.includes(m.kind))
  const months = product ? [...product.months].sort((a, b) => a - b) : []
  const [term, setTerm] = useState(Number(termParam) || months[0])

  if (!product || !model) {
    return (
      <Screen title="EV loan" onBack={nav.back}>
        <Text>This loan is not available now.</Text>
      </Screen>
    )
  }
  const allowed = monthsFor(product, record)
  const k = packageOf(product, model, allowed.includes(term) ? term : (allowed[0] ?? months[0]), null, record)
  const rule = tenorRule(product, record)
  const r = product.rules
  const mine = currentOf(requests)
  type Check = [pass: boolean, text: string, you: string]
  const checks: Check[] = [
    ...(r.grabMonths ? [[record.grabMonths >= r.grabMonths, t('Driving with Grab {n}+ months', { n: r.grabMonths }), t('You: {n} months', { n: record.grabMonths })] as Check] : []),
    ...(r.minRating ? [[record.rating >= r.minRating, t('Rating {n}+', { n: r.minRating.toFixed(1) }), t('You: {n}', { n: record.rating.toFixed(1) })] as Check] : []),
    [k.share <= r.maxShare, t('It costs less than {n}% of what you earn', { n: Math.round(r.maxShare * 100) }), t('You: about {n}% of {amt} a day', { n: Math.round(k.share * 100), amt: usd(record.avgDaily) })],
    ...(product.amountMin ? [[k.loan >= product.amountMin, t('A loan of {amt} or more', { amt: usd(product.amountMin) }), t('This loan: {n}', { n: usd(k.loan) })] as Check] : []),
    ...(r.minEarnings ? [[record.avgMonthly >= r.minEarnings, t('Earning {amt}+ a month with Grab', { amt: usd(r.minEarnings) }), t('You: {n}', { n: usd(record.avgMonthly) })] as Check] : []),
  ]
  const canApply = k.fails.length === 0

  return (
    <Screen
      title={product.name}
      onBack={nav.back}
      right={<LangToggle />}
      footer={
        inProgress(mine) ? (
          <Applied r={mine!} here={mine!.productId === product.id && mine!.modelId === model.id} />
        ) : (
          <BigButton label="Request loan" disabled={!canApply} onPress={() => nav.loanRequest(product.id, model.id, k.term)} />
        )
      }
    >
      <Road way="loan" at={1} title="Check it, then apply" />
      {/* 1. Lender, vehicle and price */}
      <Glass tint strong style={{ padding: 18, gap: 12 }}>
        <View className="flex-row items-center gap-3">
          <Logo id={product.bankId} name={product.bank} size={56} />
          <View className="flex-1">
            <Text weight="bold" className="text-lg">
              {product.bank}
            </Text>
            <Text className="text-sm text-muted">{[`${rateText(product)} ${t('a year')}`, product.approvalDays && t('answer in {n} days', { n: product.approvalDays })].filter(Boolean).join(' · ')}</Text>
          </View>
        </View>
        <View className="rounded-2xl p-3" style={{ backgroundColor: '#F5F8F5' }}>
          <Text weight="bold" className="text-lg">
            {model.name}
          </Text>
          <Text className="mb-2 text-sm text-muted">{specs(model)}</Text>
          <Fact name="Vehicle price" value={usd(model.price)} />
          {!!model.warranty && <Fact name="Battery warranty" value={t('{n} months', { n: model.warranty })} />}
          <Fact name="You pay first" value={usd(k.down)} />
          {k.fee > 0 && <Fact name="Fee, paid once" value={usd(k.fee)} />}
          <Fact name="Loan" value={usd(k.loan)} strong />
        </View>
      </Glass>

      {/* 2. What it costs each day */}
      <Section title={months.length > 1 ? 'Choose how many months' : 'What you pay'}>
        {months.length > 1 && (
          <>
            <Text className="text-sm text-muted">More months: you pay less each day. Fewer months: you pay less interest.</Text>
            <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
              {months.map((m) => (
                <MonthChoice key={m} k={packageOf(product, model, m, null, record)} on={m === k.term} off={!allowed.includes(m)} onPress={() => setTerm(m)} />
              ))}
            </View>
            {product.rules.tenors && <TenorRules rules={product.rules.tenors} months={months} mine={rule} earns={record.avgMonthly} />}
          </>
        )}
        <View className="flex-row flex-wrap items-baseline gap-x-2">
          <Text weight="bold" className="text-4xl text-primary">
            {dailyText(k)}
          </Text>
          <Text className="text-muted">a day</Text>
        </View>
        <Text className="text-sm text-muted">
          {t('Interest in total: {a}', { a: k.interest[0].toFixed(0) === k.interest[1].toFixed(0) ? usd(k.interest[0]) : `${usd(k.interest[0])}–${usd(k.interest[1])}` })}
        </Text>
      </Section>

      {/* 3. Do I qualify? */}
      <Section
        title="Can you get it?"
        right={
          <View className={cn('rounded-full px-3 py-1', canApply ? 'bg-primary' : 'bg-reward-soft')}>
            <Text weight="bold" className={cn('text-xs', canApply ? 'text-white' : 'text-reward')}>
              {canApply ? t('You can apply') : t('Not yet')}
            </Text>
          </View>
        }
      >
        {checks.map(([pass, text, you]) => (
          <View key={text} className="flex-row items-start gap-3">
            <View className={cn('mt-0.5 h-7 w-7 items-center justify-center rounded-full', pass ? 'bg-primary' : 'bg-reward-soft')}>
              <Text weight="bold" className={cn('text-xs', pass ? 'text-white' : 'text-reward')}>
                {pass ? '✓' : '✕'}
              </Text>
            </View>
            <View className="flex-1">
              <Text>{text}</Text>
              <Text className="text-xs text-muted">{you}</Text>
            </View>
          </View>
        ))}
        {k.share > r.maxShare && <Text className="text-sm text-reward">Pick more months to pay less each day.</Text>}
      </Section>

      {/* 4. What it takes */}
      <LenderSays product={product} kind={model.kind} />
      <Requirements product={product} down={k.down} />

      {/* 5. Fine print */}
      <Text className="text-center text-xs text-muted">
        The bank decides and sets the interest.
      </Text>
    </Screen>
  )
}

/** Instead of the button to apply, while a request is open. `here`: it is for this very offer. */
export function Applied({ r, here }: { r: Request; here: boolean }) {
  const { t } = useT()
  return (
    <View className="gap-2">
      <Text weight="bold" className={cn('text-center text-lg', here ? 'text-primary' : 'text-ink')}>
        {t(here ? '✓ Sent to {p}' : 'You already asked {p}', { p: r.partner })}
      </Text>
      {!here && <Text className="text-center text-sm text-muted">{r.canCancel ? 'To ask for this one, cancel that request first.' : 'You can ask for another one after you get that EV.'}</Text>}
      <BigButton outline label={t('See my request')} onPress={() => nav.request(r.id)} />
    </View>
  )
}

/** One maker option in full: what it costs, what to bring, and the button to ask. */
export function OfferDetail() {
  const { id, plan: planParam } = useLocalSearchParams<{ id: string; plan: string }>()
  const plan: MakerPlan = planParam === 'rtb' ? 'rtb' : 'rent'
  const { t } = useT()
  const { applyOffer } = useDriver()
  const { busy, problem, send } = useSend()
  const { offers, models, requests } = useCheckedView()
  const o = offers.find((x) => x.id === id)
  const model = o && models.find((m) => m.id === o.modelId)
  const [ok, setOk] = useState(false)
  if (!o || !model) {
    return (
      <Screen title="Offer" onBack={nav.back}>
        <Text>This offer is not available now.</Text>
      </Screen>
    )
  }
  const mine = currentOf(requests)
  const day = makerDaily(o, plan)
  const facts: [string, string][] = [
    ...(plan !== 'rent' ? [[t('Yours after'), t('{n} months', { n: o.rtb!.months })] as [string, string]] : []),
    [t('Free trial'), o.trialDays ? t('{n} days', { n: o.trialDays }) : t('None')],
    [t('Deposit'), o.deposit ? usd(o.deposit) : t('None')],
    ...(model.warranty ? [[t('Battery warranty'), t('{n} months', { n: model.warranty })] as [string, string]] : []),
  ]
  const bring = ['National ID card or passport', 'Driving licence']
  const note = plan === 'rent' ? 'Give it back any time.' : 'The EV is yours after the last payment.'

  return (
    <Screen
      title={PLAN_TITLE[plan]}
      onBack={nav.back}
      right={<LangToggle />}
      footer={
        inProgress(mine) ? (
          <Applied r={mine!} here={mine!.plan === plan && mine!.modelId === model.id} />
        ) : (
          <>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ok }} onPress={() => setOk(!ok)} className="min-h-12 flex-row items-center gap-3">
              <View className="h-8 w-8 items-center justify-center rounded-lg border-2" style={{ backgroundColor: ok ? GREEN : '#fff', borderColor: ok ? GREEN : '#9CA3AF' }}>
                {ok && <Text weight="bold" className="text-white">✓</Text>}
              </View>
              <Text className="flex-1">{t('Grab can show {p} how much I earn', { p: o.maker })}</Text>
            </Pressable>
            {!!problem && <Problem text={problem} />}
            <BigButton label={busy ? 'Sending…' : t('Ask {p}', { p: o.maker })} disabled={!ok || busy} onPress={() => send(() => applyOffer(plan, model.id))} />
          </>
        )
      }
    >
      <Road way="rent" at={2} title="Check it, then ask" />
      <Glass tint strong style={{ padding: 18, gap: 10 }}>
        <View className="flex-row items-center gap-3">
          <Logo id={o.makerId} name={o.maker} size={56} />
          <View className="flex-1">
            <Text weight="bold" className="text-lg">
              {model.name}
            </Text>
            <Text className="text-sm text-muted">{`${o.maker} · ${t('price')} ${usd(model.price)}`}</Text>
          </View>
        </View>
        <Text className="text-muted">{t('You pay a day')}</Text>
        <Text weight="bold" className="text-5xl text-primary">
          {usd2(day)}
        </Text>
        <Text>{t(note, { maker: o.maker })}</Text>
      </Glass>

      <Section title="What you get">
        {facts.map(([k, v]) => (
          <Fact key={k} name={k} value={v} />
        ))}
      </Section>

      <Section title="Bring">
        {bring.map((x) => (
          <View key={x} className="flex-row items-center gap-3 rounded-2xl px-3 py-3" style={{ backgroundColor: '#F5F8F5' }}>
            <Icon name="list" size={18} color={GREEN} />
            <Text className="flex-1">{x}</Text>
          </View>
        ))}
      </Section>
    </Screen>
  )
}
