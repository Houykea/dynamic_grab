// EV vs LPG comparison (assumptions from the earlier business model):
// a trip keeps ~៛8,000 after LPG vs ~៛9,900 after charging → ~៛1,900 more per trip.
export const EV_EXTRA_PER_TRIP = 1900

// Earnings yesterday, for "You earned ៛X more than yesterday"
export const YESTERDAY_KEPT = 2921

// EV price for the "Own as you drive" plan
export const EV_DAILY_USD = 5.26
export const RIEL_PER_USD = 4000 // assumption
export const EV_DAILY_RIEL = Math.round(EV_DAILY_USD * RIEL_PER_USD)
