// Where an EV motorbike or tuk-tuk charges besides public plugs: battery swap and wall sockets.
// The native version of Houykea's web screens. The rules (what fits, what it costs) are in demo/data/chargenet.
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { Screen } from '@/demo/components/screen'
import { Pill, Success } from '@/demo/ui/bits'
import { Button } from '@/demo/ui/button'
import { Card } from '@/demo/ui/card'
import { Group, Row } from '@/demo/ui/row'
import { Text } from '@/components/text'
import { rate } from '@/demo/data/chargeData'
import { vehicleTypeOf } from '@/demo/data/chargenet/network'
import {
  CHANNEL,
  PACK_KWH,
  POINT_DAILY_CAP,
  SOCKET_HOURS,
  SOCKET_KW,
  pointFits,
  pointQuote,
  profileOf,
  type ChargePoint,
  type ChargeProfile,
  type Method,
} from '@/demo/data/chargenet/points'
import { reportPoint, usePoints } from '@/demo/data/chargenet/store'
import { nowTime } from '@/demo/data/rides'
import { km } from '@/demo/data/stations'
import { riel } from '@/demo/data/types'
import { useDemo } from '@/demo/store'
import { useT } from '@/lib/i18n'

const SOURCE_LABEL: Record<ChargePoint['source'], string> = {
  'swap-partner': 'Grab swap partner',
  'grab-hub': 'Grab hub',
  merchant: 'Grab partner shop',
  'driver-report': 'Reported by drivers',
}

const WAYS: Record<Method, { icon: 'bolt' | 'battery' | 'plug'; title: string; sub: string }> = {
  plug: { icon: 'bolt', title: 'Public chargers (UnifyCharge)', sub: 'Grab price after you link UnifyCharge' },
  swap: { icon: 'battery', title: 'Battery swap', sub: 'Grab price per swap, paid in Grab' },
  socket: { icon: 'plug', title: 'Wall socket: Grab hubs and partner shops', sub: 'Pay by Grab QR at the Grab price' },
}

/** Why this point doesn't fit the driver's EV, in one line. */
function noFitReason(p: ChargePoint, prof: ChargeProfile) {
  if (p.method === 'socket') return "Your EV doesn't charge from a wall socket"
  return prof.methods.includes('swap') ? "Your battery doesn't fit this cabinet" : "Your EV doesn't use battery swap"
}

export function PlacesScreen() {
  const { t } = useT()
  const { vehicle, ev, driverPos } = useDemo()
  const points = usePoints()
  const [picked, setPicked] = useState<string | null>(null)
  const [reporting, setReporting] = useState(false)
  const profile = profileOf(vehicle.model, vehicleTypeOf(vehicle))
  const point = points.find((p) => p.id === picked)
  const list = points
    .map((p) => ({ p, dist: km(driverPos, p.pos), fits: pointFits(p, profile) }))
    .sort((a, b) => Number(b.fits) - Number(a.fits) || a.dist - b.dist)

  if (reporting) return <Report onDone={() => setReporting(false)} />
  if (point) return <Point key={point.id} point={point} dist={km(driverPos, point.pos)} profile={profile} active={ev && vehicle.status === 'active'} onClose={() => setPicked(null)} />

  return (
    <Screen title="Swap and socket places" back>
      {ev && (
        <Card className="gap-2">
          <Text className="text-muted">{t('Your EV · {model}', { model: vehicle.model })}</Text>
          <Text weight="bold">How your EV charges</Text>
          {profile.methods.map((m) => (
            <Row
              key={m}
              icon={WAYS[m].icon}
              title={m === 'swap' ? t('Battery swap · {net}', { net: profile.swap ?? '' }) : t(WAYS[m].title)}
              sub={t(WAYS[m].sub)}
            />
          ))}
        </Card>
      )}
      <Group>
        {list.map(({ p, dist, fits }) => (
          <Row
            key={p.id}
            icon={p.method === 'swap' ? 'battery' : 'plug'}
            tone={fits ? 'ev' : 'grey'}
            title={p.name}
            sub={`${dist.toFixed(1)} ${t('km ·')} ${t(p.status === 'unverified' ? 'Not checked by Grab' : fits ? 'Fits your EV' : noFitReason(p, profile))}`}
            onPress={() => setPicked(p.id)}
          />
        ))}
      </Group>
      <Button variant="outline" icon="pin" label="Report a charging spot" onPress={() => setReporting(true)} />
    </Screen>
  )
}

/** One place: what it is, what it costs, then "I'm here" and pay. */
function Point({ point: p, dist, profile, active, onClose }: { point: ChargePoint; dist: number; profile: ChargeProfile; active: boolean; onClose: () => void }) {
  const { t } = useT()
  const { vehicle, wallets, charge, payPoint } = useDemo()
  const [here, setHere] = useState(false)
  const [hours, setHours] = useState(Math.max(1, SOCKET_HOURS[vehicleTypeOf(vehicle)]))
  const [paid, setPaid] = useState<{ paid: number; saved: number } | null>(null)
  const [confirmed, setConfirmed] = useState(false)

  const swap = p.method === 'swap'
  const unverified = p.status === 'unverified'
  const fits = pointFits(p, profile)
  const qty = swap ? 1 : hours
  const used = charge.sessions.filter((s) => s.method === p.method && s.saved > 0).length
  const q = pointQuote(p, active, used, qty)
  const noPack = swap && p.ready === 0
  const low = wallets.cash < q.paid

  const pay = () => {
    payPoint({
      place: p.name,
      time: 'Today ' + nowTime(),
      kwh: swap ? PACK_KWH[p.swapNet!] : Math.round(hours * SOCKET_KW * 10) / 10,
      paid: q.paid,
      saved: q.saved,
      method: p.method,
    })
    setPaid(q)
  }

  if (paid)
    return (
      <Screen title={p.name} back={onClose}>
        <View className="items-center gap-2">
          <Success big />
          <Text weight="bold" className="text-3xl">{`${t('Paid')} ${riel(paid.paid)}`}</Text>
          {paid.saved > 0 && <Pill label={`${t('Saved')} ${riel(paid.saved)}`} />}
          <Text className="text-center text-muted">{t('Paid to {op} from your Cash Wallet. Grab pays the discount.', { op: p.operator })}</Text>
        </View>
        <Button label="Done" onPress={onClose} />
      </Screen>
    )

  if (here && (unverified || p.grabPrice === null))
    return (
      <Screen title={p.name} back={onClose}>
        <Text>{unverified ? 'Grab has not checked this spot yet. Pay the owner directly.' : 'Not a Grab partner yet. Pay the shop directly at the normal price.'}</Text>
        {unverified && (
          <Button
            variant="outline"
            disabled={confirmed}
            label={confirmed ? 'Thanks. Grab will check it.' : 'Yes, I can charge here'}
            onPress={() => {
              reportPoint({ pos: p.pos, method: p.method, name: p.name })
              setConfirmed(true)
            }}
          />
        )}
        <Button label="Close" onPress={onClose} />
      </Screen>
    )

  return (
    <Screen title={p.name} back={onClose}>
      <Text className="text-muted">{`${p.operator} · ${dist.toFixed(1)} ${t('km ·')} ${t(p.hours)}`}</Text>
      <View className="flex-row flex-wrap gap-2">
        <Pill tone="grey" label={swap ? t('Battery swap · {net}', { net: p.swapNet! }) : t('Wall socket 220V')} />
        <Pill tone={!unverified && p.grabPrice !== null ? 'green' : 'grey'} label={unverified ? 'Not checked by Grab' : p.grabPrice !== null ? SOURCE_LABEL[p.source] : 'Not a Grab partner'} />
        <Pill tone={fits ? 'green' : 'grey'} label={fits ? 'Fits your EV' : noFitReason(p, profile)} />
      </View>
      {unverified ? (
        <Text>{t('Reported by {n} drivers. Grab has not checked it yet. Call ahead.', { n: p.reports ?? 1 })}</Text>
      ) : (
        <Card className="gap-1">
          <Text weight="bold">{`${p.ready}/${p.total} ${t(swap ? 'charged packs ready' : 'sockets free')}`}</Text>
          <Text weight="bold" className="text-2xl text-primary">{`${rate(p.grabPrice ?? p.normalPrice)}${t(swap ? '/swap' : '/hour')}`}</Text>
          <Text className="text-sm text-muted">{`${t(CHANNEL[p.source])}. ${t('No UnifyCharge link needed.')}`}</Text>
        </Card>
      )}

      {!here ? (
        <Button disabled={!fits || noPack} label={!fits ? "Can't charge here" : noPack ? 'No charged packs now' : "I'm here"} onPress={() => setHere(true)} />
      ) : (
        <>
          <Text className="text-muted">
            {swap ? 'Put your empty pack in an open slot. Then scan the cabinet QR with Grab.' : 'Plug your charger into a free socket. Then scan the Grab QR at the counter.'}
          </Text>
          {!swap && (
            <View className="flex-row gap-2">
              {[1, 2, 3, 4].map((h) => (
                <Button key={h} className="flex-1" variant={hours === h ? 'primary' : 'outline'} label={`${h} ${t('h')}`} onPress={() => setHours(h)} />
              ))}
            </View>
          )}
          <Group>
            <Row title="Normal price" right={<Text weight="semibold">{riel(q.normal)}</Text>} />
            {q.saved > 0 && <Row title="Grab price" right={<Text weight="semibold" className="text-primary">{`-${riel(q.saved)}`}</Text>} />}
            <Row title="You pay" right={<Text weight="bold">{riel(q.paid)}</Text>} />
          </Group>
          {q.capped && <Text className="text-sm text-muted">{t('Grab price used {n} times today (daily limit)', { n: POINT_DAILY_CAP[p.method] })}</Text>}
          {low && <Text className="text-danger">{t('Cash Wallet has {amt}. Not enough to pay.', { amt: riel(wallets.cash) })}</Text>}
          <Button icon="scan" disabled={low} label={t('Scan and pay {amt}', { amt: riel(q.paid) })} onPress={pay} />
        </>
      )}
    </Screen>
  )
}

/** Drivers add places Grab doesn't know yet. The spot stays "Not checked by Grab" until Grab checks it. */
function Report({ onDone }: { onDone: () => void }) {
  const { t } = useT()
  const { driverPos } = useDemo()
  const [method, setMethod] = useState<'socket' | 'swap'>('socket')
  const [name, setName] = useState('')
  const [sent, setSent] = useState(false)

  return (
    <Screen title="Report a charging spot" back={onDone}>
      {sent ? (
        <>
          <Success big />
          <Text weight="bold" className="text-center">Thanks. Grab will check this spot.</Text>
          <Button label="Done" onPress={onDone} />
        </>
      ) : (
        <>
          <Text className="text-muted">A shop, garage or cabinet where EV motorbikes or tuk-tuks can charge, at your location now.</Text>
          <View className="flex-row gap-2">
            {(['socket', 'swap'] as const).map((m) => (
              <Button key={m} className="flex-1" variant={method === m ? 'primary' : 'outline'} label={m === 'socket' ? 'Wall socket' : 'Battery swap'} onPress={() => setMethod(m)} />
            ))}
          </View>
          <Text className="text-muted">Name of the place (optional)</Text>
          <TextInput className="min-h-12 rounded-2xl border border-line px-4 text-ink" value={name} maxLength={60} onChangeText={setName} placeholder={t('e.g. Sok Café')} />
          <Button
            label="Send to Grab"
            onPress={() => {
              reportPoint({ pos: driverPos, method, name })
              setSent(true)
            }}
          />
        </>
      )}
    </Screen>
  )
}
