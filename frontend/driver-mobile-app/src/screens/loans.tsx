// EV Smart Loan: the driver's request, the loans and rentals that fit, and the page of each one.
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Asset } from '@/components/asset'
import { Glass } from '@/components/glass'
import { Icon } from '@/components/icon'
import { Logo } from '@/components/logo'
import { BigButton, BottomNav, Chip, Confirm, Fact, GREEN, GlassPage, GlassTabs, Problem, RED, Section, StatRow } from '@/components/page'
import { Text } from '@/components/text'
import { KIND_LABEL, docOf, makerDaily, packageOf, rankPackages, rateText, usd, usd2, type MakerPlan, type Model, type Offer, type Package } from '@/data/loans'
import type { Repayment, Request, Stage } from '@/lib/api'
import { useT } from '@/lib/i18n'
import { nav } from '@/lib/nav'
import { useDriver, useCheckedView } from '@/lib/store'
import { cn } from '@/lib/utils'
import { useSend } from '@/screens/auth'

// Cash the driver can pay before pickup: filters out packages that need more
const CASH: [label: string, usd: number | null][] = [
  ['Any', null],
  ['$0', 0],
  ['$500', 500],
  ['$1,000', 1000],
]

const dailyText = (k: Package) => (k.high.toFixed(2) === k.low.toFixed(2) ? usd2(k.low) : `${usd2(k.low)}–${usd2(k.high)}`)

function PackageCard({ k, rank }: { k: Package; rank?: number }) {
  const { t } = useT()
  const off = k.fails.length > 0
  const best = rank === 1
  return (
    <Pressable accessibilityRole="button" onPress={() => nav.loan(k.product.id, k.model.id, k.term)} className="active:opacity-80">
      <Glass tint={best} strong={best} style={[{ padding: 16, gap: 12 }, best && { borderColor: 'rgba(11, 122, 69, 0.45)', borderWidth: 1.5 }, off && { opacity: 0.72 }]}>
        <View className="flex-row items-center gap-3">
          <Logo id={k.product.bankId} name={k.product.bank} />
          <View className="flex-1">
            <Text weight="bold" className="text-lg" numberOfLines={1}>
              {k.product.name}
            </Text>
            <Text className="text-sm text-muted">{`${k.product.bank} · ${rateText(k.product)} ${t('a year')}`}</Text>
          </View>
          {rank && (
            <View className={cn('rounded-full px-3 py-1', best ? 'bg-primary' : 'bg-white')}>
              <Text weight="bold" className={cn('text-xs', best ? 'text-white' : 'text-ink')}>
                {best ? t('★ Best fit') : `#${rank}`}
              </Text>
            </View>
          )}
        </View>
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-baseline gap-1.5">
            <Text weight="bold" className="text-4xl" style={{ color: off ? '#17261d' : GREEN }}>
              {usd2(k.low)}
            </Text>
            <Text className="text-muted">{t('a day')}</Text>
          </View>
          <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: 'rgba(11, 122, 69, 0.1)' }}>
            <Icon name="chevron" size={18} color={GREEN} />
          </View>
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
const PLAN_PIC = { rent: 'calendar', rtb: 'crown' } as const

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

/** The request to show at the top: the newest one, unless the driver cancelled it. */
export const currentOf = (requests: Request[]) => (requests[0] && requests[0].stage !== 'cancelled' ? requests[0] : null)
/** Still waiting for an answer or for the EV: only one of these at a time. */
export const inProgress = (r: Request | null) => !!r && r.stage !== 'declined' && r.stage !== 'active'

function RequestTracker({ r, onSwitch }: { r: Request; onSwitch: (path: 'bank' | 'maker') => void }) {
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
  const docs = products.find((p) => p.id === r.productId)?.docs.filter((d) => docOf(d)[1] === 'you') ?? []
  return (
    <Glass tint={!declined} strong style={{ padding: 16, gap: 12 }}>
      <View className="flex-row items-center gap-3">
        <Logo id={r.bankId ?? r.makerId} name={r.partner} size={44} />
        <View className="flex-1">
          <Text weight="bold" className="text-lg">
            {PLAN_TITLE[r.plan]}
          </Text>
          <Text className="text-sm text-muted">{`${r.partner} · ${r.model}`}</Text>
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
              <Text numberOfLines={2} weight={now ? 'bold' : 'regular'} className="px-0.5 text-center text-[11px] leading-[14px]" style={{ color: i <= step ? '#17261d' : '#9AA19D' }}>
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

      {r.stage === 'bank_review' && docs.length > 0 && (
        <View className="gap-2 rounded-2xl bg-white p-3">
          <Text weight="bold">{t('Have these ready for {p}', { p: r.partner })}</Text>
          {docs.map((x) => (
            <View key={x} className="flex-row items-center gap-2">
              <Icon name="list" size={18} color={GREEN} />
              <Text className="flex-1">{docOf(x)[0]}</Text>
            </View>
          ))}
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
          <Confirm label="Cancel my request" question="Cancel this request?" yes="Yes, cancel" busy={busy} onYes={() => send(() => cancel(r.id))} />
          {!!problem && <Problem text={problem} />}
        </View>
      )}

      {declined && (
        <View className="gap-2">
          {reason && <Text className="text-muted">{t('Reason: {r}', { r: reason })}</Text>}
          {next && <BigButton label={t('Try {bank}: {amt} a day', { bank: next.product.bank, amt: usd2(next.high) })} onPress={() => nav.loan(next.product.id, next.model.id, next.term)} />}
          <BigButton outline label={bankPath ? 'Try the EV maker' : 'Try a bank loan'} onPress={() => onSwitch(bankPath ? 'maker' : 'bank')} />
        </View>
      )}
    </Glass>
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
          <Fact name="Months with Grab" value={String(record.grabMonths)} />
          <Fact name="Trips a month" value={String(record.tripsPerMonth)} />
          <Fact name="Rating" value={record.rating.toFixed(1)} />
          <Fact name="Average a month" value={usd(record.avgMonthly)} />
          <Text className="pt-1 text-xs text-muted">{t('Only {p} can see it, because you said yes.', { p: r.partner })}</Text>
        </View>
      )}
    </View>
  )
}

/** The 3 packages that fit this driver best, then the rest. */
function LoanRecommendations({ model }: { model: Model }) {
  const { products, record } = useCheckedView()
  const { t } = useT()
  const [cash, setCash] = useState<number | null>(null)
  const [more, setMore] = useState(false)
  const { fit, other } = rankPackages(products, model, cash, record)

  return (
    <View className="gap-3">
      <View className="gap-2">
        <Text weight="semibold">How much can you pay first?</Text>
        <GlassTabs items={CASH.map(([l]) => t(l))} value={t(CASH.find(([, v]) => v === cash)![0])} onChange={(l) => setCash(CASH.find(([x]) => t(x) === l)![1])} />
      </View>
      <View className="flex-row items-end justify-between pt-1">
        <Text weight="bold" className="text-lg">
          Best for you
        </Text>
        <Text className="text-xs text-muted">{`${model.name} · ${usd(model.price)}`}</Text>
      </View>
      {fit.length ? (
        fit.slice(0, 3).map((k, i) => <PackageCard key={k.product.id} k={k} rank={i + 1} />)
      ) : (
        <Glass style={{ padding: 16, gap: 6 }}>
          <Text weight="bold">No loan fits you yet</Text>
          <Text className="text-muted">{other.length ? 'See below what each bank asks for. You can also rent first.' : 'No bank has a loan for this EV yet. Try renting.'}</Text>
        </Glass>
      )}
      {fit.length > 3 || other.length ? (
        <Pressable accessibilityRole="button" onPress={() => setMore(!more)}>
          <Glass radius={999} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Text weight="semibold" className="text-primary">
              {more ? t('Show less') : t('See all {n} loans', { n: fit.length + other.length })}
            </Text>
          </Glass>
        </Pressable>
      ) : null}
      {more && fit.slice(3).map((k) => <PackageCard key={k.product.id} k={k} />)}
      {more && other.length > 0 && <Text weight="bold">You cannot get these yet</Text>}
      {more && other.map((k) => <PackageCard key={k.product.id} k={k} />)}
    </View>
  )
}

/** One maker option: what it costs a day, in one line. */
function PlanCard({ plan, o, onPress }: { plan: MakerPlan; o: Offer; onPress: () => void }) {
  const { t } = useT()
  const day = makerDaily(o, plan)
  const line = plan === 'rent' ? t('Give it back any time') : t('Yours after {n} months', { n: o.rtb!.months })
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <Glass style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: '#F1F8F4' }}>
          <Asset name={PLAN_PIC[plan]} size={40} />
        </View>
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

/** What the maker of this EV offers: rent or rent to buy. */
function MakerOptions({ model }: { model: Model }) {
  const { t } = useT()
  const { offers } = useCheckedView()
  const o = offers.find((x) => x.modelId === model.id)
  if (!o) {
    return (
      <Glass style={{ padding: 16 }}>
        <Text weight="bold">You cannot rent this EV. Try a bank loan.</Text>
      </Glass>
    )
  }
  const plans = (['rent', 'rtb'] as const).filter((p) => (p === 'rent' ? o.rent : o.rtb))
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <Logo id={o.makerId} name={o.maker} size={44} />
        <View className="flex-1">
          <Text weight="bold" className="text-lg">
            {model.name}
          </Text>
          <Text className="text-sm text-muted">{`${o.maker} · ${t('price')} ${usd(model.price)}`}</Text>
        </View>
      </View>
      <View className="flex-row flex-wrap gap-1.5">
        {o.trialDays > 0 && <Chip label={t('{n} days free trial', { n: o.trialDays })} />}
        <Chip label={o.deposit ? t('{amt} deposit', { amt: usd(o.deposit) }) : t('No deposit')} />
      </View>
      {plans.map((p) => (
        <PlanCard key={p} plan={p} o={o} onPress={() => nav.makerOffer(o.id, p)} />
      ))}
    </View>
  )
}

/** The "EV Smart Loan" tab: where my request is, then bank or maker, then the best options. */
export function SmartLoan() {
  const { kinds, kind, setKind, ofKind, model, setModelId } = useDriver()
  const { requests, record } = useCheckedView()
  const { t } = useT()
  const { from } = useLocalSearchParams<{ from?: 'bank' | 'maker' }>()
  const mine = currentOf(requests)
  const [path, setPath] = useState<'bank' | 'maker'>(from ?? (mine && mine.plan !== 'loan' ? 'maker' : 'bank'))
  const choice = (id: 'bank' | 'maker', pic: 'money' | 'tuktuk', title: string, sub: string) => {
    const on = path === id
    return (
      <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setPath(id)} className="flex-1 active:opacity-80">
        {/* colours as styles: class names that change after the first render don't update on the web */}
        <View className="min-h-32 items-center justify-center gap-1 rounded-3xl p-3" style={{ backgroundColor: on ? '#E8F6EE' : '#fff', borderWidth: 2, borderColor: on ? GREEN : '#DDE5DF' }}>
          {on && (
            <View style={{ position: 'absolute', top: 10, right: 10, width: 24, height: 24, borderRadius: 12, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' }}>
              <Text weight="bold" className="text-xs" style={{ color: '#fff' }}>
                ✓
              </Text>
            </View>
          )}
          <Asset name={pic} size={48} />
          <Text weight="bold" className="text-lg" style={{ color: on ? GREEN : '#17261d' }}>
            {t(title)}
          </Text>
          <Text className="text-center text-xs" style={{ color: '#6B7280' }}>
            {t(sub)}
          </Text>
        </View>
      </Pressable>
    )
  }
  return (
    <GlassPage title="EV Smart Loan" tabs={<BottomNav active="smartloan" />}>
      {mine && <RequestTracker key={mine.id} r={mine} onSwitch={setPath} />}
      {/* An EV the driver already has stays here while they ask for another one */}
      {requests.filter((r) => r.repayment && r !== mine).map((r) => (
        <RequestTracker key={r.id} r={r} onSwitch={setPath} />
      ))}
      <View style={{ borderRadius: 26, padding: 18, backgroundColor: GREEN, flexDirection: 'row', alignItems: 'center', gap: 10, overflow: 'hidden' }}>
        <View className="flex-1 gap-1.5">
          <Text weight="bold" className="text-2xl leading-8" style={{ color: '#fff' }}>
            Own your EV, pay daily
          </Text>
          <Text style={{ color: 'rgba(255, 255, 255, 0.85)' }}>Loans and rentals that fit you.</Text>
          <View className="flex-row flex-wrap gap-1.5 pt-1.5">
            {[t('{n} months with Grab', { n: record.grabMonths }), t('Rating {n}', { n: record.rating.toFixed(1) }), t('About {amt} a day', { amt: usd(record.avgDaily) })].map((l) => (
              <View key={l} className="rounded-full px-2.5 py-1" style={{ backgroundColor: 'rgba(255, 255, 255, 0.2)' }}>
                <Text weight="semibold" className="text-xs" style={{ color: '#fff' }}>
                  {l}
                </Text>
              </View>
            ))}
          </View>
        </View>
        <Asset name={kind === 'tuk-tuk' ? 'tuktuk' : 'bolt'} size={92} />
      </View>
      {!model && (
        <Glass style={{ padding: 16 }}>
          <Text weight="bold">No EVs yet. Come back soon.</Text>
        </Glass>
      )}
      {model && (
        <View className="gap-2">
          <Text weight="bold" className="text-lg">
            Which EV?
          </Text>
          {kinds.length > 1 && <GlassTabs items={kinds.map((k) => t(KIND_LABEL[k]))} value={t(KIND_LABEL[kind])} onChange={(l) => setKind(kinds.find((k) => t(KIND_LABEL[k]) === l)!)} />}
          {ofKind.map((m) => (
            <ModelRow key={m.id} m={m} on={m.id === model.id} onPress={() => setModelId(m.id)} />
          ))}
        </View>
      )}
      {model && (
        <View className="gap-2">
          <Text weight="bold" className="text-lg">
            Get it from
          </Text>
          <View className="flex-row gap-3">
            {choice('bank', 'money', 'Bank', 'Loan')}
            {choice('maker', 'tuktuk', 'Maker', 'Rent · Rent to buy')}
          </View>
        </View>
      )}
      {model && (path === 'bank' ? <LoanRecommendations model={model} /> : <MakerOptions model={model} />)}
    </GlassPage>
  )
}

function ModelRow({ m, on, onPress }: { m: Model; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      className="min-h-16 flex-row items-center gap-3 rounded-2xl px-4 py-2 active:opacity-80"
      style={{ backgroundColor: on ? '#E8F6EE' : '#fff', borderWidth: 2, borderColor: on ? GREEN : '#DDE5DF' }}
    >
      <View className="flex-1">
        <Text weight="bold">{m.name}</Text>
        <Text className="text-xs text-muted">{specs(m)}</Text>
      </View>
      <Text weight="bold">{usd(m.price)}</Text>
    </Pressable>
  )
}
const specs = (m: Model) => [m.maker, m.range && `${m.range} km`, m.battery && `${m.battery} kWh`].filter(Boolean).join(' · ')

/** Everything a driver should know before applying: cost per day, whether they qualify, documents and next steps. */
export function LoanDetail() {
  const { id, model: modelParam, term: termParam } = useLocalSearchParams<{ id: string; model: string; term: string }>()
  const { t } = useT()
  const { applyLoan } = useDriver()
  const { busy, problem, send } = useSend()
  const { products, models, requests, record } = useCheckedView()
  const product = products.find((p) => p.id === id)
  const model = models.find((m) => m.id === modelParam && product?.kinds.includes(m.kind))
  const months = product ? [...product.months].sort((a, b) => a - b) : []
  const [term, setTerm] = useState(Number(termParam) || months[0])
  const [ok, setOk] = useState(false)

  if (!product || !model) {
    return (
      <GlassPage title="EV loan" onBack={nav.back}>
        <Text>This loan is not available now.</Text>
      </GlassPage>
    )
  }
  const k = packageOf(product, model, months.includes(term) ? term : months[0], null, record)
  const r = product.rules
  const mine = currentOf(requests)
  type Check = [pass: boolean, text: string, you: string]
  const checks: Check[] = [
    [record.grabMonths >= r.grabMonths, t('Driving with Grab {n}+ months', { n: r.grabMonths }), t('You: {n} months', { n: record.grabMonths })],
    [record.rating >= r.minRating, t('Rating {n}+', { n: r.minRating.toFixed(1) }), t('You: {n}', { n: record.rating.toFixed(1) })],
    [k.share <= r.maxShare, t('It costs less than {n}% of what you earn', { n: Math.round(r.maxShare * 100) }), t('You: about {n}% of {amt} a day', { n: Math.round(k.share * 100), amt: usd(record.avgDaily) })],
    ...(r.minEarnings ? [[record.avgMonthly >= r.minEarnings, t('Earning {amt}+ a month with Grab', { amt: usd(r.minEarnings) }), t('You: {n}', { n: usd(record.avgMonthly) })] as Check] : []),
  ]
  const canApply = k.fails.length === 0
  const apply = () => send(() => applyLoan(product.id, model.id, k.term))

  return (
    <GlassPage
      title={product.name}
      onBack={nav.back}
      footer={
        inProgress(mine) ? (
          <Applied partner={mine!.partner} />
        ) : (
          <>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ok }} onPress={() => setOk(!ok)} className="min-h-11 flex-row items-center gap-3">
              <View className="h-7 w-7 items-center justify-center rounded-lg border-2" style={{ backgroundColor: ok ? GREEN : '#fff', borderColor: ok ? GREEN : '#9CA3AF' }}>
                {ok && <Text weight="bold" className="text-white">✓</Text>}
              </View>
              <Text className="flex-1 text-sm">{t('Grab can show {bank} how much I earn', { bank: product.bank })}</Text>
            </Pressable>
            {!!problem && <Problem text={problem} />}
            <BigButton label={busy ? 'Sending…' : t('Apply with {bank}', { bank: product.bank })} disabled={!ok || !canApply || busy} onPress={apply} />
          </>
        )
      }
    >
      {/* 1. Lender, vehicle and price */}
      <Glass tint strong style={{ padding: 18, gap: 12 }}>
        <View className="flex-row items-center gap-3">
          <Logo id={product.bankId} name={product.bank} size={56} />
          <View className="flex-1">
            <Text weight="bold" className="text-lg">
              {product.bank}
            </Text>
            <Text className="text-sm text-muted">{`${rateText(product)} ${t('a year')} · ${t('answer in {n} days', { n: product.approvalDays })}`}</Text>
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
          <Fact name="Loan" value={usd(k.loan)} strong />
        </View>
      </Glass>

      {/* 2. What it costs each day */}
      <Section title="What you pay each day">
        <GlassTabs items={months.map((m) => t('{n} months', { n: m }))} value={t('{n} months', { n: k.term })} onChange={(l) => setTerm(months.find((m) => t('{n} months', { n: m }) === l)!)} />
        <Text weight="bold" className="text-4xl text-primary">
          {dailyText(k)}
        </Text>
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

      {/* 4. Documents */}
      <Section title="Papers to bring">
        {product.docs.map((d) => {
          const [label, who] = docOf(d)
          return (
            <View key={d} className="flex-row items-center gap-3 rounded-2xl px-3 py-2.5" style={{ backgroundColor: '#F5F8F5' }}>
              <Icon name="list" size={18} color={GREEN} />
              <Text className="flex-1">{label}</Text>
              <Text weight="semibold" className={cn('text-xs', who === 'you' ? 'text-muted' : 'text-primary')}>
                {who === 'you' ? 'You' : who === 'grab' ? 'Grab sends it' : 'The maker sends it'}
              </Text>
            </View>
          )
        })}
      </Section>

      {/* 5. Fine print */}
      <Text className="text-center text-xs text-muted">
        The bank decides and sets the interest.
      </Text>
    </GlassPage>
  )
}

/** After applying: one line, and the way to follow it. */
function Applied({ partner }: { partner: string }) {
  const { t } = useT()
  return (
    <View className="gap-2">
      <Text weight="bold" className="text-center text-lg text-primary">
        {t('✓ Sent to {p}', { p: partner })}
      </Text>
      <BigButton outline label={t('See my request')} onPress={() => nav.tab('smartloan')} />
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
      <GlassPage title="Offer" onBack={nav.back}>
        <Text>This offer is not available now.</Text>
      </GlassPage>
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
    <GlassPage
      title={PLAN_TITLE[plan]}
      onBack={nav.back}
      footer={
        inProgress(mine) ? (
          <Applied partner={mine!.partner} />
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
    </GlassPage>
  )
}
