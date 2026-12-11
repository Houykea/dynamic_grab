// Every action of the demo. This is the only file that changes when a real backend arrives:
// each action would call the server, and useData() would subscribe to its live updates.
import { useSyncExternalStore } from 'react'
import {
  mockData, STATIONS, MAX_DISCOUNT, BATTERY_KWH, DEMO_CODE,
  EV_LIST_PRICE, EV_FLEET_PRICE, BANK_RATE, LOAN_YEARS,
} from './mockData.js'

const KEY = 'ev-hub-demo'
const fresh = () => structuredClone(mockData)
const load = () => {
  try {
    // fresh() first, so data saved by an older version still has every field
    return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY)) }
  } catch {
    return fresh()
  }
}

let state = load()
const listeners = new Set()
const emit = () => listeners.forEach((l) => l())

// A change in another tab of this page shows up here too
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return
  state = load()
  emit()
})

// ---------- link to the driver app (mobile/) ----------
let remote = { discount: null, driver: null, repair: null }
const remoteListeners = new Set()
const setRemote = (next) => {
  if (!next || JSON.stringify(next) === JSON.stringify(remote)) return
  remote = next
  remoteListeners.forEach((l) => l())
}
const api = (body) =>
  fetch('/api/shared', body && { method: 'POST', body: JSON.stringify(body) })
    .then((r) => (r.ok ? r.json() : null))
    .then(setRemote)
    .catch(() => {})

/** The app follows the discount once Grab has approved (or declined) the charging deal. */
const publishDiscount = () => {
  const status = state.deals.find((d) => d.id === 'charge')?.status
  api({ discount: status === 'live' ? state.rates.discount : status === 'declined' ? 0 : null })
}

const poll = () => api()
publishDiscount()
setInterval(poll, 2000)

/** What the driver app has sent: its wallet and plan, and any repair request. */
export const useAppDriver = () =>
  useSyncExternalStore(
    (l) => {
      remoteListeners.add(l)
      return () => remoteListeners.delete(l)
    },
    () => remote,
  )

export const setAppRepair = (status) => remote.repair && api({ repair: { ...remote.repair, status } })

const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const useData = () => useSyncExternalStore(subscribe, () => state)

function update(change) {
  const next = structuredClone(state)
  change(next)
  state = next
  localStorage.setItem(KEY, JSON.stringify(next))
  emit()
  publishDiscount()
}

const now = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const log = (s, app, text) => {
  s.feed.unshift({ id: `F${s.feed.length + 1}`, time: now(), app, text })
}
const nextId = (letter, list) => letter + String(list.length + 1).padStart(2, '0')

// ---------- read helpers ----------
export const dealLive = (s, id) => s.deals.find((d) => d.id === id)?.status === 'live'
export const driverOf = (s, vehicle) => s.drivers.find((d) => d.id === vehicle.driverId)
export const vehicleOf = (s, driverId) => s.vehicles.find((v) => v.driverId === driverId)
export const evPrice = (s) => (dealLive(s, 'maker') ? EV_FLEET_PRICE : EV_LIST_PRICE)
export const loanMonthly = (amount) => {
  const r = BANK_RATE / 12
  return (amount * r) / (1 - (1 + r) ** -(LOAN_YEARS * 12))
}

/** Price per kWh a Grab driver pays now: discounted only while the Charge+ deal is live. */
export const driverPrice = (s) => s.rates.price * (1 - (dealLive(s, 'charge') ? s.rates.discount : 0) / 100)

// ---------- actions ----------
/** Grab staff change the agreed discount. New charges use it; past charges keep what was paid. */
export function setChargeDiscount(percent) {
  const discount = Math.round(percent)
  if (!(discount >= 0 && discount <= MAX_DISCOUNT) || discount === state.rates.discount) return
  update((s) => {
    log(s, 'Partner portal', `Charging discount changed from ${s.rates.discount}% to ${discount}%`)
    s.rates.discount = discount
  })
}

export function approveDeal(dealId) {
  update((s) => {
    const deal = s.deals.find((d) => d.id === dealId)
    deal.status = 'live'
    log(s, 'Partner portal', `${deal.partner} ${deal.type.toLowerCase()} deal is now live`)
  })
}

export function declineDeal(dealId) {
  update((s) => {
    const deal = s.deals.find((d) => d.id === dealId)
    deal.status = 'declined'
    log(s, 'Partner portal', `${deal.partner} ${deal.type.toLowerCase()} deal was declined`)
  })
}

/** Returns an error message, or null when the EV and driver were added. */
export function addVehicleAndInvite(name, phone) {
  const clean = phone.trim()
  if (state.drivers.some((d) => digits(d.phone) === digits(clean))) return 'That phone number already has a driver.'
  update((s) => {
    const driverId = nextId('D', s.drivers)
    const id = nextId('V', s.vehicles)
    s.drivers.push({ id: driverId, name: name.trim(), phone: clean, verified: false })
    s.vehicles.push({ id, fuel: 'EV', driverId, battery: 55, health: 100, status: 'Idle', owned: true })
    log(s, 'Rental company', `Added EV ${id} and invited ${name.trim()}`)
  })
  return null
}

export function applyForLoan(count) {
  if (!dealLive(state, 'bank')) return
  const id = nextId('L', state.loans)
  update((s) => {
    const amount = count * evPrice(s)
    s.loans.push({ id, count, amount, monthly: loanMonthly(amount), status: 'pending', time: now() })
    log(s, 'Rental company', `Applied for a loan for ${count} EV${count > 1 ? 's' : ''}`)
  })
  answerLoan(id)
}

// Stands in for the bank's answer
const waiting = new Set()
function answerLoan(id) {
  const timer = setTimeout(() => {
    waiting.delete(timer)
    if (state.loans.find((l) => l.id === id)?.status !== 'pending') return
    update((s) => {
      s.loans.find((l) => l.id === id).status = 'approved'
      log(s, 'Partner bank', `Loan ${id} approved`)
    })
  }, 2500)
  waiting.add(timer)
}
// A loan still pending after a reload gets its answer too
state.loans.filter((l) => l.status === 'pending').forEach((l) => answerLoan(l.id))

const digits = (v) => v.replace(/\D/g, '')

export const findDriver = (s, phone) => s.drivers.find((d) => digits(d.phone) === digits(phone))

/** Demo code only: no SMS is sent. */
export function verifyDriver(phone, code) {
  const driver = findDriver(state, phone)
  if (!driver || code !== DEMO_CODE) return false
  if (!driver.verified)
    update((s) => {
      findDriver(s, phone).verified = true
      log(s, 'Driver app', `${driver.name} verified their phone`)
    })
  return true
}

export function startCharging(vehicleId) {
  update((s) => {
    const v = s.vehicles.find((x) => x.id === vehicleId)
    if (v.fuel !== 'EV' || v.status !== 'Idle' || v.battery >= 100) return
    const added = Math.min(40, 100 - v.battery)
    const kwh = (BATTERY_KWH * added) / 100
    const paid = Math.round(kwh * driverPrice(s))
    const saved = Math.round(kwh * s.rates.price) - paid
    s.chargingSessions.unshift({
      id: nextId('C', s.chargingSessions), vehicleId, station: STATIONS[0],
      from: v.battery, to: v.battery + added, kwh, paid, saved, time: now(),
    })
    v.battery += added
    v.status = 'Charging'
    log(s, 'Driver app', `${driverOf(s, v).name} started charging ${v.id} (${v.battery}%)`)
  })
}

export function stopCharging(vehicleId) {
  update((s) => {
    const v = s.vehicles.find((x) => x.id === vehicleId)
    if (v.status !== 'Charging') return
    v.status = 'Idle'
    log(s, 'Driver app', `${v.id} finished charging`)
  })
}

const FARE = 12000 // riel
const BATTERY_PER_TRIP = 9

/** type: 'green' (EV) or 'standard' (petrol / LPG). Returns the trip id, or null if no vehicle is free. */
export function bookRide(type) {
  const free = state.vehicles.filter(
    (v) => v.status === 'Idle' && driverOf(state, v).verified && (type === 'green' ? v.fuel === 'EV' && v.battery > 20 : v.fuel !== 'EV'),
  )
  // The newest driver first, so the one invited in the demo gets the ride
  const v = free.at(-1)
  if (!v) return null
  const id = nextId('T', state.trips)
  update((s) => {
    const car = s.vehicles.find((x) => x.id === v.id)
    car.status = 'On trip'
    if (car.fuel === 'EV') car.battery -= BATTERY_PER_TRIP
    s.trips.unshift({ id, vehicleId: car.id, driverId: car.driverId, type, fare: FARE, status: 'on trip', time: now() })
    log(s, 'Passenger page', `${type === 'green' ? 'Green EV' : 'Standard'} ride booked with ${driverOf(s, car).name}`)
  })
  return id
}

export const openTrip = (s, vehicleId) => s.trips.find((t) => t.vehicleId === vehicleId && t.status === 'on trip')

export function completeTrip(tripId, app = 'Passenger page') {
  update((s) => {
    const trip = s.trips.find((t) => t.id === tripId)
    if (!trip || trip.status === 'done') return
    trip.status = 'done'
    const car = s.vehicles.find((v) => v.id === trip.vehicleId)
    if (car.status === 'On trip') car.status = 'Idle'
    log(s, app, `Trip ${trip.id} completed`)
  })
}

export function bookService(vehicleId) {
  update((s) => {
    const v = s.vehicles.find((x) => x.id === vehicleId)
    if (v.status !== 'Idle') return
    v.status = 'In service'
    s.serviceBookings.unshift({ id: nextId('S', s.serviceBookings), vehicleId, status: 'booked', time: now() })
    log(s, 'Rental company', `Booked service for ${v.id}`)
  })
}

export const openService = (s, vehicleId) => s.serviceBookings.find((b) => b.vehicleId === vehicleId && b.status !== 'done')

/** The driver reports a problem from the road. */
export function requestRepair(vehicleId, problem) {
  if (openService(state, vehicleId)) return
  update((s) => {
    const v = s.vehicles.find((x) => x.id === vehicleId)
    v.status = 'Needs repair'
    s.serviceBookings.unshift({ id: nextId('S', s.serviceBookings), vehicleId, problem, status: 'requested', time: now() })
    log(s, 'Driver app', `${driverOf(s, v).name} asked for repair on ${v.id}: ${problem.toLowerCase()}`)
  })
}

export function sendMechanic(bookingId) {
  update((s) => {
    const b = s.serviceBookings.find((x) => x.id === bookingId)
    if (b.status !== 'requested') return
    b.status = 'booked'
    s.vehicles.find((x) => x.id === b.vehicleId).status = 'In service'
    log(s, 'Rental company', `Sent a mechanic to ${b.vehicleId}`)
  })
}

export function finishService(bookingId) {
  update((s) => {
    const b = s.serviceBookings.find((x) => x.id === bookingId)
    b.status = 'done'
    const v = s.vehicles.find((x) => x.id === b.vehicleId)
    v.status = openTrip(s, v.id) ? 'On trip' : 'Idle'
    if (v.health) v.health = Math.min(100, v.health + 3)
    log(s, 'Rental company', `Service done for ${v.id}`)
  })
}

export function resetDemo() {
  waiting.forEach(clearTimeout)
  waiting.clear()
  state = fresh()
  localStorage.setItem(KEY, JSON.stringify(state))
  emit()
  api({ reset: true }).then(publishDiscount)
}
