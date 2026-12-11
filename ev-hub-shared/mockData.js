// All values are sample data until partners confirm them.
export const mockData = {
  deals: [
    {
      id: 'charge', partner: 'Charge+', type: 'Charging', status: 'pending',
      summary: 'Discounted charging for Grab EV drivers at partner stations.',
      terms: [], // shown from `rates` below
    },
    {
      id: 'bank', partner: 'Partner bank', type: 'EV loan', status: 'pending',
      summary: 'Loans for rental companies and drivers buying electric tuk-tuks.',
      terms: [['Interest', '7.5% a year'], ['Length', '4 years'], ['Down payment', '0%']],
    },
    {
      id: 'maker', partner: 'EV maker', type: 'Vehicle price', status: 'pending',
      summary: 'A bulk price for rental companies buying electric tuk-tuks.',
      terms: [['List price', '$4,200'], ['Bulk price', '$3,900'], ['Warranty', 'Battery 5 years']],
    },
  ],
  // The one place charging rates live. price: riel per kWh, set by Charge+. discount: percent, set by Grab staff.
  rates: { price: 750, discount: 15 },
  // The company that owns the EVs and rents them to Grab drivers
  fleet: { name: 'Phnom Penh EV Rental (pilot)' },
  vehicles: [
    { id: 'V01', fuel: 'EV', driverId: 'D01', battery: 82, health: 97, status: 'On trip', owned: true },
    { id: 'V02', fuel: 'EV', driverId: 'D02', battery: 64, health: 95, status: 'Idle', owned: true },
    { id: 'V03', fuel: 'EV', driverId: 'D03', battery: 31, health: 88, status: 'Idle', owned: true },
    { id: 'V04', fuel: 'Petrol', driverId: 'D04', battery: null, health: null, status: 'Idle', owned: true },
    { id: 'V05', fuel: 'LPG', driverId: 'D05', battery: null, health: null, status: 'Idle', owned: true },
    { id: 'V06', fuel: 'LPG', driverId: 'D06', battery: null, health: null, status: 'Idle', owned: false },
  ],
  drivers: [
    { id: 'D01', name: 'Dara', phone: '012 000 001', verified: true },
    { id: 'D02', name: 'Sophea', phone: '012 000 002', verified: true },
    { id: 'D03', name: 'Vichea', phone: '012 000 003', verified: true },
    { id: 'D04', name: 'Sokha', phone: '012 000 004', verified: true },
    { id: 'D05', name: 'Chanthy', phone: '012 000 005', verified: true },
    { id: 'D06', name: 'Rithy', phone: '012 000 006', verified: true },
  ],
  loans: [],
  chargingSessions: [],
  // Dara starts the demo on a trip
  trips: [{ id: 'T01', vehicleId: 'V01', driverId: 'D01', type: 'green', fare: 12000, status: 'on trip', time: '08:30' }],
  serviceBookings: [],
  feed: [],
}

export const STATIONS = ['Charge+ Toul Kork', 'Charge+ Aeon Mall 1', 'Charge+ Riverside']
export const MAX_DISCOUNT = 50 // percent
export const BATTERY_KWH = 12
export const DEMO_CODE = '1234'
export const PROBLEMS = ['Flat tyre', 'Battery or charging', 'Brakes', 'Motor will not start', 'Something else']
export const EV_LIST_PRICE = 4200 // USD
export const EV_FLEET_PRICE = 3900 // USD, once the EV maker deal is live
export const MIN_WALLET = 40000 // riel
export const FUND_PER_TRIP = 100 // riel
export const BANK_RATE = 0.075
export const LOAN_YEARS = 4
