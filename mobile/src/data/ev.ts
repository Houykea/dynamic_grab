// EV vs LPG comparison, estimate for a 3 km trip: LPG about ៛460, charging about ៛130.
export const EV_EXTRA_PER_TRIP = 300

// Earnings yesterday, for "You earned ៛X more than yesterday"
export const YESTERDAY_KEPT = 2921

// Daily incentive: serve this many customers in a day to get the reward (riel)
export const DAILY_GOAL = 7
export const DAILY_REWARD = 10000

// Battery Fund (sample): added per finished trip, plus what the demo driver has saved so far
export const FUND_PER_TRIP = 100
export const FUND_SAVED = 182000

// Lowest "Own as you drive" payment: cheapest EV, old tuk-tuk in good condition
export const EV_DAILY_USD = 2
export const RIEL_PER_USD = 4000 // assumption
export const EV_DAILY_RIEL = Math.round(EV_DAILY_USD * RIEL_PER_USD)
