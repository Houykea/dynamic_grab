// The 3D icons of the driver app (frontend/driver-mobile-app/assets/icons3d), so the web and the app look like one family.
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

/** Each leg of the relay: Grab finds the driver, the bank pays, the maker hands over, the driver is on the road. */
export const LEG_ART: Record<string, ArtName> = { grab: 'phone', bank: 'money', maker: 'tuktuk', charge: 'pin' }

/** The steps for a new partner, joining through the API. */
export const STEP_ART: Record<string, ArtName> = { talk: 'phone', register: 'link', sandbox: 'chart', live: 'crown' }

/** The two partner types on the home page. */
export const PART_ART: Record<string, ArtName> = { banks: 'money', makers: 'tuktuk' }
