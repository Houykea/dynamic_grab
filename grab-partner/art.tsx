// The 3D icons of the driver app (mobile/assets/icons3d), so the web and the app look like one family.
import battery from './assets/battery.png'
import bolt from './assets/bolt.png'
import calendar from './assets/calendar.png'
import chart from './assets/chart.png'
import crown from './assets/crown.png'
import gift from './assets/gift.png'
import link from './assets/link.png'
import money from './assets/money.png'
import phone from './assets/phone.png'
import pin from './assets/pin.png'
import shield from './assets/shield.png'
import tuktuk from './assets/tuktuk.png'
import wallet from './assets/wallet.png'
import wrench from './assets/wrench.png'

export const ART = { battery, bolt, calendar, chart, crown, gift, link, money, phone, pin, shield, tuktuk, wallet, wrench }
export type ArtName = keyof typeof ART

/** Each leg of the relay: Grab finds the driver, the bank pays, the maker hands over, charging keeps it going. */
export const LEG_ART: Record<string, ArtName> = { grab: 'phone', bank: 'money', maker: 'tuktuk', charge: 'bolt' }

/** The four steps for a new partner. */
export const STEP_ART: Record<string, ArtName> = { submitted: 'phone', review: 'chart', contract: 'shield', active: 'crown' }

/** The three partner types on the home page. */
export const PART_ART: Record<string, ArtName> = { banks: 'money', makers: 'tuktuk', charging: 'bolt' }

/** A picture for a stat card, from words in its label. */
const STAT_WORDS: [RegExp, ArtName][] = [
  [/warranty|claim/i, 'wrench'],
  [/stock|orders|EVs on the road/i, 'tuktuk'],
  [/energy|charg|linked/i, 'bolt'],
  [/promotion/i, 'gift'],
  [/partner/i, 'link'],
  [/approval|rate|on time/i, 'chart'],
  [/decision|waiting|behind/i, 'calendar'],
  [/owes|paid|collected|outstanding|loan/i, 'money'],
  [/driver/i, 'pin'],
]
export const statArt = (label: string): ArtName | undefined => STAT_WORDS.find(([re]) => re.test(label))?.[1]

export function Art({ name, size = 40 }: { name: ArtName; size?: number }) {
  return <img className="gp-art" src={ART[name]} width={size} height={size} alt="" aria-hidden />
}
