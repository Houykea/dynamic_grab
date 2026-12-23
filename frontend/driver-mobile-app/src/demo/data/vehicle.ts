export type Vehicle = {
  kind: string
  model: string
  plate: string
  status: 'active' | 'review'
}

// Before the driver has an EV. The kind comes from the real account; the model and plate are made up
export const CURRENT_VEHICLE: Vehicle = { kind: 'Tuk-tuk · LPG', model: 'Bajaj RE', plate: '2AB-1234', status: 'active' }
export const DEMO_EV: Vehicle = { kind: 'EV tuk-tuk', model: 'Bajaj RE E-TEC', plate: '2AB-1234', status: 'active' }

// Example models for the picker (illustrative)
export const EV_MODELS: Record<'EV tuk-tuk' | 'EV motorbike', string[]> = {
  'EV tuk-tuk': ['Bajaj RE E-TEC', 'Piaggio Ape E-City', 'Other EV tuk-tuk'],
  'EV motorbike': ['Honda EM1 e:', 'Yadea G5', 'VinFast Evo200', 'Other EV motorbike'],
}
