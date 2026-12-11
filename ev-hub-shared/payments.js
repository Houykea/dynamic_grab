// Who pays whom. Drivers pay rent and loans to the partner directly: Grab does not collect them. Amounts are samples.
import { driverPrice } from './actions.js'
import { perKwh, riel } from './ui.jsx'

export const payments = (s) => [
  ['Rider', 'Driver', 'Ride fare', `${riel(12000)} a trip`],
  ['Driver', 'Charge+', 'Charging, with the Grab discount', `${perKwh(driverPrice(s))} per kWh`],
  ['Driver', 'Rental company', 'EV rent, paid to the company directly', '$5–7 a day'],
  ['Grab', 'Driver', 'Battery Fund, daily reward, referral', `${riel(100)} a trip · ${riel(10000)} · ${riel(40000)}`],
  ['Driver or rental company', 'Bank or microfinance', 'EV loan, paid to the lender directly', 'Set by the lender'],
  ['Partners', 'Grab', 'Fee for being listed or for referrals, if any', 'To be agreed'],
]
