// What the agent shows under its answers: the steps it took, choices to compare, a request ready to check, and where a request is.
// Only the driver can send: the agent fills in the card, and the driver ticks the box and taps Send.
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Icon } from '@/components/icon'
import { Logo } from '@/components/logo'
import { BigButton, Fact, GREEN, Problem } from '@/components/page'
import { Text } from '@/components/text'
import { usd, usd2 } from '@/data/loans'
import { optionOf, type Option } from '@/data/options'
import { currentOf, inProgress } from '@/data/requests'
import { ENERGY_A_DAY } from '@/data/sample'
import { nav as go } from '@/demo/store'
import type { AgentPick, AgentStep, AgentTurn, Request } from '@/lib/api'
import { useT } from '@/lib/i18n'
import { nav } from '@/lib/nav'
import { useDriver, useView } from '@/lib/store'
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

export function OptionCards({ picks, busy, onAsk }: { picks: AgentPick[]; busy: boolean; onAsk: (text: string) => void }) {
  const { t } = useT()
  const open = useOpen()
  const get = useOption()
  return picks.map((pick, i) => {
    const o = get(pick)
    if (!o) return null
    const first = i === 0
    return (
      <View key={i} style={[box, first && { borderWidth: 2, borderColor: GREEN }]}>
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
            onPress={() => onAsk(t('Apply for {o}, {m} months', { o: o.partner, m: o.months! }))}
            className="items-center justify-center rounded-2xl active:opacity-80"
            style={{ minHeight: 48, backgroundColor: first ? GREEN : '#E8F3EC', opacity: busy ? 0.5 : 1 }}
          >
            <Text weight="semibold" style={{ color: first ? '#fff' : GREEN }}>
              Prepare this one
            </Text>
          </Pressable>
        )}
      </View>
    )
  })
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
      <Pressable accessibilityRole="button" onPress={() => go.push('tryev')} className="items-center justify-center rounded-2xl bg-primary-soft active:opacity-80" style={{ minHeight: 48 }}>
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
      className={mine ? 'self-end bg-primary' : 'self-start bg-surface'}
      style={{ maxWidth: '90%', borderRadius: 18, borderBottomRightRadius: mine ? 4 : 18, borderBottomLeftRadius: mine ? 18 : 4, paddingHorizontal: 14, paddingVertical: 10 }}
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
