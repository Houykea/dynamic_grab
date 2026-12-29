// One way to get an EV, worked out in full. The agent only names a choice; every number on the screen comes from here.
import type { AgentPick, DriverView, GrabRecord } from '@/lib/api'
import { lendsFor, makerDaily, packageOf, rankPackages, type Model } from './loans'

export type Option = {
  pick: AgentPick
  /** The bank or EV maker that gets the request */
  partner: string
  partnerId: string
  model: Model
  /** Daily payment: a range until the bank sets the interest */
  low: number
  high: number
  first: number
  months: number | null // null for rent, which has no end
  total: number | null
  /** Of what the driver earns a day, at the highest payment */
  share: number
  rate: [min: number, max: number] | null
  /** The bank does not publish its interest: the payments are our estimate */
  estimate: boolean
  /** false: the bank does not say it lends for this kind of vehicle, so the driver has to ask first */
  lends: boolean
}

type Shop = Pick<DriverView, 'products' | 'models' | 'offers'>

/** null: this choice is not offered now, or the driver does not meet the bank's rules. */
export function optionOf(pick: AgentPick, { products, models, offers }: Shop, me: GrabRecord): Option | null {
  const model = models.find((m) => m.id === pick.modelId)
  if (!model) return null
  if (pick.plan === 'loan') {
    const product = products.find((p) => p.id === pick.productId)
    if (!product || !product.kinds.includes(model.kind) || !product.months.includes(pick.term)) return null
    const k = packageOf(product, model, pick.term, null, me)
    return k.fails.length ? null : { pick, partner: product.bank, partnerId: product.bankId, model, low: k.low, high: k.high, first: k.down, months: k.term, total: k.total, share: k.share, rate: [product.rateMin, product.rateMax], estimate: !!product.rateEstimate, lends: lendsFor(product, model.kind) }
  }
  const o = offers.find((x) => x.modelId === model.id)
  if (!o || !o[pick.plan]) return null
  const day = makerDaily(o, pick.plan)
  const months = pick.plan === 'rtb' ? o.rtb!.months : null
  return { pick, partner: o.maker, partnerId: o.makerId, model, low: day, high: day, first: o.deposit, months, total: months && day * 30 * months + o.deposit, share: day / me.avgDaily, rate: null, estimate: false, lends: true }
}

/** Every way to own this EV that the driver can ask for. `best`: one for each bank, the same ones and order as on Try out EV, then rent to buy. */
export function optionsFor(model: Model, shop: Shop, me: GrabRecord) {
  const loan = (productId: string, term: number) => optionOf({ plan: 'loan', productId, modelId: model.id, term }, shop, me)
  const rtb = optionOf({ plan: 'rtb', modelId: model.id }, shop, me)
  const some = (list: (Option | null)[]) => list.filter((x) => x !== null)
  return {
    best: some([...rankPackages(shop.products, model, null, me).fit.map((k) => loan(k.product.id, k.term)), rtb]),
    all: some([...shop.products.flatMap((p) => p.months.map((m) => loan(p.id, m))), rtb]),
  }
}
