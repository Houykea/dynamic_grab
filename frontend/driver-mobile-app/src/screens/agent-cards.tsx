// What the agent shows under its answers: the steps it took, choices to compare, a request ready to check, and where a request is.
// Only the driver can send: the agent fills in the card, and the driver ticks the box and taps Send.
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Asset } from '@/components/asset'
import { Enter } from '@/components/enter'
import { Icon } from '@/components/icon'
import { Logo } from '@/components/logo'
import { BigButton, Fact, GREEN, Problem } from '@/components/page'
import { Text } from '@/components/text'
import { docOf, usd, usd2 } from '@/data/loans'
import { optionOf, type Option } from '@/data/options'
import { currentOf, inProgress } from '@/data/requests'
import { ENERGY_A_DAY } from '@/data/sample'
import type { AgentPick, AgentStep, AgentTurn, Request } from '@/lib/api'
import { useT } from '@/lib/i18n'
import { nav } from '@/lib/nav'
import { useDriver, useView } from '@/lib/store'
import { slotsOf, usePapers, type Slot } from '@/lib/papers'
import { PhotoMenu, VisitBank } from '@/screens/loan-request'
import { useSend } from '@/screens/auth'
import { PLAN_TITLE, SAY } from '@/screens/loans'

const DID: Record<AgentStep, string> = {
  earnings: 'Checked your earnings',
  offers: 'Looked up the EV offers',
  compare: 'Compared daily and total cost',
  costs: 'Worked out the costs',
  draft: 'Filled in your request',
  status: 'Checked your request',
  rules: 'Checked the rules',
}

export function Steps({ steps }: { steps: AgentStep[] }) {
  return (
    <View className="gap-1">
      {steps.map((s, i) => (
        <View key={i} className="flex-row items-center gap-2">
          <Icon name="check" size={16} color={GREEN} />
          <Text className="flex-1 text-muted" style={{ fontSize: 13, lineHeight: 20 }}>
            {DID[s]}
          </Text>
        </View>
      ))}
    </View>
  )
}

const dayText = (o: Option) => (o.low.toFixed(2) === o.high.toFixed(2) ? usd2(o.high) : `${usd2(o.low)}–${usd2(o.high)}`)
const box = { borderRadius: 18, borderWidth: 1, borderColor: '#DDE5DF', backgroundColor: '#fff', padding: 16, gap: 12 } as const

/** The driver has a request already, so another one cannot be sent. */
function useOpen() {
  const request = currentOf(useView().requests)
  return !!request && (inProgress(request) || request.stage === 'active')
}

function useOption() {
  const { record, ...shop } = useView()
  return (pick: AgentPick) => (record ? optionOf(pick, shop, record) : null)
}

function OptionList({ picks, busy, onAsk, plain }: { picks: AgentPick[]; busy: boolean; onAsk: (text: string) => void; plain?: boolean }) {
  const { t } = useT()
  const open = useOpen()
  const get = useOption()
  return picks.map((pick, i) => {
    const o = get(pick)
    if (!o) return null
    const first = i === 0 && !plain
    return (
      <Pressable key={i} accessibilityRole="button" disabled={busy || open} onPress={() => onAsk(o.months ? t('Apply for {o}, {m} months', { o: o.partner, m: o.months }) : t('Apply for {o}', { o: o.partner }))} style={[box, first && { borderWidth: 2, borderColor: GREEN }]}>
        <View className="flex-row items-center gap-3">
          <Logo id={o.partnerId} name={o.partner} size={40} />
          <View className="flex-1">
            <Text weight="bold" style={{ fontSize: 15, lineHeight: 22 }}>
              {o.partner}
            </Text>
            <Text className="text-muted" style={{ fontSize: 13, lineHeight: 19 }}>
              {`${t(PLAN_TITLE[pick.plan])} · ${o.model.name}`}
            </Text>
          </View>
          <View className="items-end">
            <Text weight="bold" style={{ fontSize: 18, lineHeight: 26, color: first ? GREEN : '#17261d' }}>
              {dayText(o)}
            </Text>
            <Text className="text-muted" style={{ fontSize: 12, lineHeight: 17 }}>
              a day
            </Text>
          </View>
        </View>
        {o.total !== null && (
          <Text className="text-muted" style={{ fontSize: 13, lineHeight: 19 }}>
            {t('About {n} in total over {m} months', { n: usd(o.total), m: o.months! })}
          </Text>
        )}
        {!open && (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => onAsk(o.months ? t('Apply for {o}, {m} months', { o: o.partner, m: o.months }) : t('Apply for {o}', { o: o.partner }))}
            className="items-center justify-center rounded-2xl active:opacity-80"
            style={{ minHeight: 48, backgroundColor: first ? GREEN : '#E8F3EC', opacity: busy ? 0.5 : 1 }}
          >
            <Text weight="semibold" style={{ color: first ? '#fff' : GREEN }}>
              {t('Apply for this one')}
            </Text>
          </Pressable>
        )}
      </Pressable>
    )
  })
}

/** The best choice in full: a picture, the price, the months to pick from, what it costs against what it saves, and one button. */
function FeaturedOption({ pick, busy, onAsk }: { pick: AgentPick; busy: boolean; onAsk: (text: string) => void }) {
  const { t } = useT()
  const { products } = useView()
  const open = useOpen()
  const get = useOption()
  const months = pick.plan === 'loan' ? [...(products.find((p) => p.id === pick.productId)?.months ?? [])].sort((a, b) => a - b).filter((m) => get({ ...pick, term: m })) : []
  const [term, setTerm] = useState(pick.plan === 'loan' ? pick.term : 0)
  const o = (pick.plan === 'loan' && get({ ...pick, term })) || get(pick)
  if (!o) return null
  const pay = o.high
  const save = Math.max(0, ENERGY_A_DAY.fuel - ENERGY_A_DAY.charging)
  const most = Math.max(pay, save, 0.01)
  const kind = o.model.kind
  const apply = o.months ? t('Apply for {o}, {m} months', { o: o.partner, m: o.months }) : t('Apply for {o}', { o: o.partner })
  return (
    <View className="overflow-hidden" style={{ borderRadius: 24, backgroundColor: '#E9F4EC' }}>
      <View className="items-center justify-center" style={{ backgroundColor: '#F8D55B', height: 150 }}>
        {kind === 'tuk-tuk' ? <Asset name="tuktuk" size={130} /> : <Icon name={kind === 'car' ? 'car' : 'bolt'} size={72} color="#0B5C33" />}
      </View>
      <View className="gap-3 p-4">
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1">
            <Text weight="bold" className="text-lg">
              {`${t(PLAN_TITLE[pick.plan])} · ${o.partner}`}
            </Text>
            <Text className="text-sm text-muted">{o.model.name}</Text>
          </View>
          <View className="items-end">
            <Text weight="bold" style={{ fontSize: 24, lineHeight: 32 }}>
              {dayText(o)}
            </Text>
            <Text className="text-sm text-muted">{t('a day')}</Text>
          </View>
        </View>
        {months.length > 1 && (
          <View className="flex-row flex-wrap gap-2">
            {months.map((m) => {
              const on = m === term
              return (
                <Pressable key={m} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setTerm(m)} className="items-center justify-center active:opacity-80" style={{ flexGrow: 1, flexBasis: '22%', minHeight: 44, borderRadius: 12, backgroundColor: on ? '#17261d' : '#fff', borderWidth: 1, borderColor: on ? '#17261d' : '#DDE5DF' }}>
                  <Text weight="semibold" className="text-sm" style={{ color: on ? '#fff' : '#17261d' }}>
                    {t('{n} months', { n: m })}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        )}
        <View className="gap-3">
          <View className="gap-1">
            <View className="flex-row justify-between">
              <Text className="text-sm">{t('You pay a day')}</Text>
              <Text weight="semibold" className="text-sm">
                {usd2(pay)}
              </Text>
            </View>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: '#fff' }}>
              <View style={{ height: 10, borderRadius: 5, width: `${(100 * pay) / most}%`, backgroundColor: '#17261d' }} />
            </View>
          </View>
          <View className="gap-1">
            <View className="flex-row justify-between">
              <Text weight="semibold" className="text-sm text-primary">
                {t('You save on energy a day (estimate)')}
              </Text>
              <Text weight="bold" className="text-sm text-primary">
                {usd2(save)}
              </Text>
            </View>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: '#fff' }}>
              <View style={{ height: 10, borderRadius: 5, width: `${(100 * save) / most}%`, backgroundColor: GREEN }} />
            </View>
          </View>
        </View>
        {!open && (
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => onAsk(apply)} className="items-center justify-center active:opacity-80" style={{ minHeight: 52, borderRadius: 16, backgroundColor: GREEN, opacity: busy ? 0.5 : 1 }}>
            <Text weight="bold" style={{ color: '#fff' }}>
              {t(pick.plan === 'loan' ? 'Apply for this loan' : 'Apply for this one')}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  )
}

export function OptionCards({ picks, busy, onAsk }: { picks: AgentPick[]; busy: boolean; onAsk: (text: string) => void }) {
  const { t } = useT()
  if (!picks.length) return null
  if (picks.length > 1)
    return (
      <Enter delay={120} style={{ gap: 12 }}>
        <OptionList picks={picks} busy={busy} onAsk={onAsk} />
      </Enter>
    )
  return (
    <>
      <Enter delay={120}>
        <FeaturedOption pick={picks[0]} busy={busy} onAsk={onAsk} />
      </Enter>
      {picks.length > 1 && (
        <Enter delay={240} style={{ gap: 12 }}>
          <Text weight="semibold" className="text-muted">
            {t('Other ways')}
          </Text>
          <OptionList picks={picks.slice(1)} busy={busy} onAsk={onAsk} plain />
        </Enter>
      )}
    </>
  )
}

/** The whole application inside the chat: details, photos one by one, the tick, send, and a "complete" card once it is sent. */
function ApplicationCard({ pick, o }: { pick: Extract<AgentPick, { plan: 'loan' }>; o: Option }) {
  const { t, date } = useT()
  const { applyLoan } = useDriver()
  const { products, requests, record } = useView()
  const { photos } = usePapers()
  const { busy, problem, send } = useSend()
  const [ok, setOk] = useState(false)
  const [missed, setMissed] = useState(false)
  const [asking, setAsking] = useState<{ slot: Slot; title: string } | null>(null)
  const product = products.find((p) => p.id === pick.productId)
  const mine = currentOf(requests)
  const sent = !!mine && inProgress(mine) && mine.productId === pick.productId && mine.modelId === pick.modelId ? mine : null
  // Every photo to add, with the name of its paper
  const all = (product?.docs ?? []).flatMap((d) => {
    const found = slotsOf(d, false)
    if (!found) return []
    return found.slots.map((slot) => ({ slot, title: found.slots.length > 1 ? `${t(docOf(d)[0])}: ${t(slot.label)}` : t(docOf(d)[0]) }))
  })
  const left = all.filter((x) => !photos[x.slot.id])
  const idLeft = left.some((x) => x.slot.id.startsWith('id'))
  const steps: [title: string, note: string, done: boolean][] = [
    [t('Name and phone'), t('From your Grab account'), true],
    [t('Earnings'), t('Your last {n} months on Grab', { n: record!.grabMonths }), true],
    [t('Loan'), `${o.model.name} · ${dayText(o)} ${t('a day')} · ${t('{n} months', { n: o.months! })}`, true],
    [t('Photos of your papers'), left.length ? t('{a} of {b} added', { a: all.length - left.length, b: all.length }) : t('All {n} added', { n: all.length }), left.length === 0],
    [t('Your approval'), sent ? t('Sent to {b}', { b: o.partner }) : t('Check and sign at the end'), !!sent],
  ]
  const done = steps.filter((s) => s[2]).length
  // After a new photo it asks for the next one
  const added = () => {
    const fresh = asking && left.some((x) => x.slot.id === asking.slot.id)
    const after = fresh ? left.filter((x) => x.slot.id !== asking.slot.id) : []
    setAsking(after[0] ?? null)
  }
  const submit = () => {
    if (!ok) return setMissed(true)
    send(() => applyLoan(pick.productId, pick.modelId, o.months!, all.map((x) => x.slot.id)))
  }
  return (
    <View className="gap-3">
      {sent && (
        <Enter>
          <View className="items-center gap-2 rounded-3xl px-4 py-5" style={{ backgroundColor: '#E8F3EC' }}>
            <View className="items-center justify-center rounded-full bg-primary" style={{ width: 52, height: 52 }}>
              <Icon name="check" size={30} color="#fff" />
            </View>
            <Text weight="bold" className="text-center text-xl">
              {t('Application complete')}
            </Text>
            <Text className="text-center text-sm text-muted">{t('Sent to {b} on {d}', { b: o.partner, d: date(sent.sentAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })}</Text>
            <Text className="text-center text-sm">{product?.approvalDays ? t('{b} is checking it. It takes about {n} days. I will tell you here and in your Inbox.', { b: o.partner, n: product.approvalDays }) : t('{b} is checking it. I will tell you here and in your Inbox.', { b: o.partner })}</Text>
          </View>
        </Enter>
      )}
      <Enter delay={sent ? 150 : 120}>
        <View style={[box, { gap: 14 }]}>
          <View className="flex-row items-center justify-between">
            <Text weight="bold" className="text-lg">
              {t('Your application')}
            </Text>
            <Text className="text-sm text-muted">{t('{a} of {b} done', { a: done, b: steps.length })}</Text>
          </View>
          <View className="flex-row gap-1.5">
            {steps.map((s, i) => (
              <View key={i} className="flex-1" style={{ height: 6, borderRadius: 3, backgroundColor: s[2] ? GREEN : '#DDE5DF' }} />
            ))}
          </View>
          {steps.map(([title, note, ok], i) => (
            <Enter key={title} delay={200 + i * 90} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View className="items-center justify-center rounded-full" style={{ width: 26, height: 26, borderWidth: 2, borderColor: ok ? GREEN : '#C9D3CC', backgroundColor: ok ? GREEN : '#fff' }}>
                {ok && <Icon name="check" size={15} color="#fff" />}
              </View>
              <View className="flex-1">
                <Text weight="semibold">{title}</Text>
                <Text className="text-sm text-muted">{note}</Text>
              </View>
            </Enter>
          ))}
        </View>
      </Enter>
      {!sent && left.length > 0 && (
        <>
          <Text className="text-sm">{t('Next are your papers. Hold each one flat and I will read it.')}</Text>
          <BigButton label={t(idLeft ? 'Take a photo of my ID' : 'Add {n} photos', { n: left.length })} onPress={() => setAsking(left[0])} />
        </>
      )}
      {!sent && left.length === 0 && (
        <>
          <Text className="text-sm">{t('Last step: tick the box and send it.')}</Text>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ok }} onPress={() => { setOk(!ok); setMissed(false) }} className="min-h-11 flex-row items-center gap-3">
            <View className="h-7 w-7 items-center justify-center rounded-lg border-2" style={{ backgroundColor: ok ? GREEN : '#fff', borderColor: ok ? GREEN : missed ? '#C0392B' : '#9CA3AF' }}>
              {ok && <Icon name="check" size={17} color="#fff" />}
            </View>
            <Text className="flex-1 text-sm">{t('Grab can show {bank} my earnings and these photos', { bank: o.partner })}</Text>
          </Pressable>
          {missed && <Problem text="Tick the box first." />}
          {!!problem && <Problem text={problem} />}
          <BigButton label={busy ? 'Sending…' : t('Send request to {b}', { b: o.partner })} disabled={busy} onPress={submit} />
        </>
      )}
      {!sent && <Text className="text-center text-sm text-muted">{t('Nothing goes to {b} until you say yes.', { b: o.partner })}</Text>}
      {sent && (
        <>
          <Text weight="bold">{t('After {p} says yes, take these to the bank', { p: o.partner })}</Text>
          {product && <VisitBank product={product} down={o.first} maker={o.model.maker} />}
          <BigButton outline label={t('See my request')} onPress={() => nav.request(sent.id)} />
        </>
      )}
      {asking && (
        <PhotoMenu key={asking.slot.id} slot={asking.slot} title={asking.title} count={t('Photo {a} of {b}', { a: all.findIndex((x) => x.slot.id === asking.slot.id) + 1, b: all.length })} has={!!photos[asking.slot.id]} onAdded={added} onClose={() => setAsking(null)} />
      )}
    </View>
  )
}
/** Where one day's earnings go: the payment, charging, and what is left. */
function DayBar({ earn, pay }: { earn: number; pay: number }) {
  const { charging } = ENERGY_A_DAY
  const parts: [name: string, amount: number, color: string][] = [
    ['Payment', pay, '#0F3D24'],
    ['Charging', charging, '#F2A72E'],
    ['You keep', Math.max(0, earn - pay - charging), '#7CCFA0'],
  ]
  return (
    <View className="gap-2">
      <View className="flex-row overflow-hidden" style={{ height: 20, borderRadius: 7, gap: 2 }}>
        {parts.map(([name, amount, color]) => (
          <View key={name} style={{ flexGrow: amount, flexBasis: 0, minWidth: 6, backgroundColor: color }} />
        ))}
      </View>
      <View className="flex-row gap-2">
        {parts.map(([name, amount, color]) => (
          <View key={name} className="flex-1">
            <View className="flex-row items-center gap-1.5">
              <View style={{ width: 8, height: 8, borderRadius: 3, backgroundColor: color }} />
              <Text className="text-muted" style={{ fontSize: 12, lineHeight: 18, flexShrink: 1 }}>
                {name}
              </Text>
            </View>
            <Text weight="bold" style={{ fontSize: 15, lineHeight: 22 }}>
              {usd2(amount)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
}

/** The request the agent filled in. */
export function Draft({ pick, at }: { pick: AgentPick; at: number }) {
  const { t } = useT()
  const { applyOffer } = useDriver()
  const { requests, record } = useView()
  const { busy, problem, send } = useSend()
  const [agree, setAgree] = useState(false)
  const [missed, setMissed] = useState(false)
  const open = useOpen()
  const o = useOption()(pick)
  if (!o || !record) return null
  // Sent from this card: the same choice, after the agent prepared it
  const sent = requests.find((r) => r.plan === pick.plan && r.modelId === pick.modelId && (pick.plan !== 'loan' || (r.productId === pick.productId && r.loan?.term === pick.term)) && Date.parse(r.sentAt) >= at)
  const submit = () => {
    if (!agree) return setMissed(true)
    if (pick.plan !== 'loan') send(() => applyOffer(pick.plan, pick.modelId))
  }
  if (pick.plan === 'loan') {
    const mine = currentOf(requests)
    // Asking is open until sent; then this card shows it as complete
    if (!open || (mine && mine.productId === pick.productId && mine.modelId === pick.modelId)) return <ApplicationCard pick={pick} o={o} />
  }
  return (
    <>
      <View style={[box, { borderWidth: 2, borderColor: sent ? '#DDE5DF' : '#F2A72E' }]}>
        <View className="self-start" style={{ backgroundColor: sent ? '#E8F3EC' : '#FFF4D6', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 2 }}>
          <Text weight="semibold" style={{ fontSize: 13, lineHeight: 20, color: sent ? GREEN : '#8A5A12' }}>
            {sent ? 'Sent' : 'Ready for you to check'}
          </Text>
        </View>
        <Text weight="bold" style={{ fontSize: 17, lineHeight: 25 }}>
          {`${t(PLAN_TITLE[pick.plan])} · ${o.partner}`}
        </Text>
        <View className="gap-1.5">
          <Fact name={`${o.model.maker} ${o.model.name}`} value={usd(o.model.price)} />
          <Fact name={pick.plan === 'loan' ? 'You pay first' : 'Deposit'} value={usd(o.first)} />
          {o.months !== null && <Fact name="How long to pay" value={t('{n} months', { n: o.months })} />}
          {o.rate && <Fact name="Interest" value={`${o.rate[0] === o.rate[1] ? o.rate[0] : `${o.rate[0]}–${o.rate[1]}`}% ${t('a year')}`} />}
          {o.total !== null && <Fact name="Total you pay, about" value={usd(o.total)} />}
        </View>
        <View className="gap-3 border-t border-line pt-3">
          <Fact strong name="Payment each day" value={dayText(o)} />
          <DayBar earn={record.avgDaily} pay={o.high} />
        </View>
        {/* A loan also needs photos of papers, and is sent from that page */}
        {!sent && !open && pick.plan === 'loan' && (
          <>
            <BigButton label="Next: add photos" onPress={() => nav.loanRequest(pick.productId, pick.modelId, pick.term)} />
            <BigButton outline label="Change something" onPress={() => nav.loan(pick.productId, pick.modelId, pick.term)} />
          </>
        )}
        {!sent && !open && pick.plan !== 'loan' && (
          <>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: agree }}
              onPress={() => {
                setAgree(!agree)
                setMissed(false)
              }}
              className="flex-row gap-3 py-1"
            >
              <View className="items-center justify-center rounded-lg border-2" style={{ width: 28, height: 28, backgroundColor: agree ? GREEN : '#fff', borderColor: agree ? GREEN : missed ? '#C0392B' : '#9CA3AF' }}>
                {agree && <Icon name="check" size={17} color="#fff" />}
              </View>
              <Text className="flex-1" style={{ fontSize: 14, lineHeight: 21 }}>
                {`${t('Grab can show {p} how much I earn', { p: o.partner })}. ${t('You can cancel until they decide.')}`}
              </Text>
            </Pressable>
            {missed && <Problem text="Tick the box first." />}
            {!!problem && <Problem text={problem} />}
            <BigButton label={busy ? 'Sending…' : t('Send to {b}', { b: o.partner })} disabled={busy} onPress={submit} />
            <BigButton
              outline
              label="Change something"
              onPress={() => nav.evStep('rent', { step: '2', model: pick.modelId })}
            />
          </>
        )}
      </View>
      {sent && (
        <>
          <Bubble text={t('Sent to {b}. I will show the answer here and on Try out EV.', { b: o.partner })} />
          <StatusCard request={sent} />
        </>
      )}
    </>
  )
}

export function StatusCard({ request }: { request?: Request }) {
  const { t } = useT()
  const { requests } = useView()
  const r = request ?? requests[0]
  if (!r) return null
  return (
    <View style={box}>
      <View className="flex-row items-center gap-3">
        <Logo id={r.bankId ?? r.makerId} name={r.partner} size={40} />
        <Text weight="semibold" className="flex-1 text-muted" style={{ fontSize: 13, lineHeight: 19 }}>
          {`${t(PLAN_TITLE[r.plan])} · ${r.partner}`}
        </Text>
      </View>
      <Text weight="bold" style={{ fontSize: 16, lineHeight: 24 }}>
        {t(SAY[r.stage], { p: r.partner, maker: r.maker })}
      </Text>
      <Pressable accessibilityRole="button" onPress={() => nav.status(r.id)} className="items-center justify-center rounded-2xl bg-primary-soft active:opacity-80" style={{ minHeight: 48 }}>
        <Text weight="semibold" className="text-primary">
          Open my request
        </Text>
      </Pressable>
    </View>
  )
}

export function Bubble({ text, mine }: { text: string; mine?: boolean }) {
  return (
    <View
      className={mine ? 'self-end bg-primary' : 'self-start'}
      style={mine ? { maxWidth: '90%', borderRadius: 20, borderBottomRightRadius: 6, paddingHorizontal: 16, paddingVertical: 10 } : { maxWidth: '96%' }}
    >
      <Text style={{ fontSize: 15, lineHeight: 23, color: mine ? '#fff' : '#17261d' }}>{text}</Text>
    </View>
  )
}

/** The card of one answer. */
export function TurnCard({ turn, busy, onAsk }: { turn: AgentTurn; busy: boolean; onAsk: (text: string) => void }) {
  const { card, at = 0 } = turn
  if (card?.kind === 'options') return <OptionCards picks={card.picks} busy={busy} onAsk={onAsk} />
  if (card?.kind === 'draft') return <Draft pick={card.pick} at={at} />
  if (card?.kind === 'status') return <StatusCard />
  return null
}
