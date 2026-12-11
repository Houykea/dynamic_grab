# EV Pledge (mobile)

Driver app prototype for switching to EV tuk-tuks, in Khmer and English.
It covers the petrol and EV driver flows of the web prototype: rides, earnings,
wallet, incentives, bookings, charging, warranty, help and offers.

All data is sample data. There is no backend, login or payment; call buttons
show a demo message and the UnifyCharge sign-in is a mock.

## Run on your phone (Windows)

1. Install Node.js, and the **Expo Go** app on your phone.
2. In this folder: `npm install`, then `npm start`.
3. Scan the QR code. The phone and computer must be on the same Wi-Fi.

Preview in a browser with `npm run web` (the map is replaced by a placeholder).

## Design rules

- Green is the brand and action colour: headers, buttons, the active tab and the
  soft backdrop behind icons. UnifyCharge screens use that partner's blue.
- `Icon` (simple line icons) for anything you operate: tabs, headers, arrows,
  buttons, lists and map controls.
- `Asset` (3D art, `assets/icons3d`, AI-generated for this app) only for
  pictures: shortcut cards, big illustrations and map markers.
- Large text and touch targets, with a label under every icon, for drivers who
  are not used to apps.

## Stack

Expo (React Native, TypeScript), Expo Router, NativeWind, components in
`src/components/ui`, `react-native-maps`, `@gorhom/bottom-sheet`, Inter and
Kantumruy Pro.

## Before a real release

- A Google Maps API key for Android builds (Expo Go does not need one).
- Real station, price and driver data from partners.
- Remove "Grab" wording and banners unless Grab is a partner.
