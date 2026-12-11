export type Vehicle = {
  kind: string
  model: string
  plate: string
  status: 'active' | 'review'
}

// Current vehicle on the driver's Grab profile (petrol side)
export const CURRENT_VEHICLE: Vehicle = { kind: 'Tuk-tuk · LPG', model: 'Bajaj RE', plate: '2AB-1234', status: 'active' }

// Example models for the picker (illustrative)
export const EV_MODELS: Record<'EV tuk-tuk' | 'EV motorbike' | 'EV car', string[]> = {
  'EV tuk-tuk': ['Bajaj RE E-TEC', 'Piaggio Ape E-City', 'Other EV tuk-tuk'],
  'EV car': ['BYD Dolphin', 'BYD Atto 3', 'Other EV car'],
  'EV motorbike': ['Honda EM1 e:', 'Yadea G5', 'VinFast Evo200', 'Other EV motorbike'],
}
