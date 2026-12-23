import type { LatLngTuple } from '@/data/geo'
import type { Vehicle } from '../vehicle'

/**
 * SAMPLE charging network on UnifyCharge (Phnom Penh). Not live data.
 *
 * direct  = charger connects straight to UnifyCharge with OCPP; the operator manages it
 *           in the UnifyCharge CPO Portal; payments settle directly to the operator.
 * roaming = charger runs on another network's own software, linked to UnifyCharge with OCPI;
 *           shown with a ROAMING badge; UnifyCharge collects and settles with that network.
 */
export type VehicleType = '2W' | '3W' | '4W'
export type Network = 'direct' | 'roaming'

export type Operator = { id: string; name: string; network: Network; partyId: string }
export type Connector = { label: string; fits: VehicleType[] }

export type ChargeStation = {
  id: string
  kind: 'charge'
  name: string
  area: string
  pos: LatLngTuple
  hours: string
  operatorId: string
  network: Network
  free: number
  total: number
  connectors: Connector[]
  normalPrice: number // KHR per kWh, the public UnifyCharge price
}

export const NORMAL_PRICE = 750

export const OPERATORS: Operator[] = [
  { id: 'op-edc', name: 'EDC', network: 'direct', partyId: 'EDC' },
  { id: 'op-sokha', name: 'Sokha Charging', network: 'direct', partyId: 'SKC' },
  { id: 'op-voltnet', name: 'VoltNet', network: 'roaming', partyId: 'VNT' },
]

const AC7: Connector = { label: 'Type 2 AC 7 kW', fits: ['2W', '3W', '4W'] }

export const CHARGE_STATIONS: ChargeStation[] = [
  { id: 'c2', kind: 'charge', name: 'Aeon Mall 1', area: 'Chamkar Mon', pos: [11.5487, 104.9372], hours: 'Open 24h', operatorId: 'op-edc', network: 'direct', free: 3, total: 4, connectors: [AC7, { label: 'CCS2 120 kW', fits: ['4W'] }], normalPrice: NORMAL_PRICE },
  { id: 'c4', kind: 'charge', name: 'Toul Kork St 315', area: 'Toul Kork', pos: [11.58, 104.9], hours: 'Open 24h', operatorId: 'op-edc', network: 'direct', free: 2, total: 3, connectors: [AC7], normalPrice: NORMAL_PRICE },
  { id: 'c3', kind: 'charge', name: 'Olympic Stadium', area: '7 Makara', pos: [11.559, 104.9115], hours: '6:00–22:00', operatorId: 'op-sokha', network: 'direct', free: 1, total: 2, connectors: [AC7, { label: 'CCS2 120 kW', fits: ['4W'] }], normalPrice: NORMAL_PRICE },
  { id: 'c1', kind: 'charge', name: 'Riverside Sisowath', area: 'Daun Penh', pos: [11.569, 104.9295], hours: 'Open 24h', operatorId: 'op-voltnet', network: 'roaming', free: 1, total: 2, connectors: [{ label: 'Type 2 AC 22 kW', fits: ['3W', '4W'] }], normalPrice: NORMAL_PRICE },
  { id: 'c5', kind: 'charge', name: 'Koh Pich', area: 'Chamkar Mon', pos: [11.545, 104.94], hours: 'Open 24h', operatorId: 'op-voltnet', network: 'roaming', free: 4, total: 4, connectors: [{ label: 'CCS2 320 kW', fits: ['4W'] }, { label: 'GB/T 160 kW', fits: ['4W'] }], normalPrice: NORMAL_PRICE },
]

/** Max kWh per driver per day at the Grab price (about 2–3 full charges). Sample values. */
export const DAILY_CAP: Record<VehicleType, number> = { '2W': 6, '3W': 20, '4W': 80 }

/** kWh in one demo charge, close to a real battery top-up for each vehicle type. */
export const DEMO_KWH: Record<VehicleType, number> = { '2W': 3, '3W': 6, '4W': 30 }

export const VEHICLE_LABEL: Record<VehicleType, string> = { '2W': 'EV motorbike', '3W': 'EV tuk-tuk', '4W': 'EV car' }

export function vehicleTypeOf(v: Pick<Vehicle, 'kind'>): VehicleType {
  const k = v.kind.toLowerCase()
  if (k.includes('car')) return '4W'
  if (k.includes('motorbike') || k.includes('moto')) return '2W'
  return '3W'
}

export const operatorOf = (s: Pick<ChargeStation, 'operatorId'>) => OPERATORS.find((o) => o.id === s.operatorId)!
export const stationById = (id: string) => CHARGE_STATIONS.find((s) => s.id === id)
