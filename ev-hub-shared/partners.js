// Possible partners, from public news and websites. None has agreed to anything yet.
// The driver app has the same list in mobile/src/data/partners.ts: change both together.
export const PARTNERS = {
  rent: [
    {
      name: 'ONiON Mobility',
      kind: 'EV tuk-tuk maker, Phnom Penh',
      offer: 'Makes the ONiON T1 e-tuk-tuk (about $4,000–5,000) and has leased e-tuk-tuks to ride-hailing drivers.',
      note: 'Some drivers reported battery and repair problems. Ask about service before you sign.',
      contact: '18th floor, No. 176, Street 63, BKK1, Phnom Penh',
      source: 'https://cambodianess.com/article/electric-tuk-tuk-sales-fail-to-soar',
    },
    {
      name: 'EZ Go',
      kind: 'Tuk-tuk rental, Phnom Penh',
      offer: 'Rents tuk-tuks to drivers for $7 a day. Its tuk-tuks run on LPG today, so it would need to add EVs.',
      contact: 'Contact details not found yet',
      source: 'https://vodenglish.news/?p=29876',
    },
  ],
  loan: [
    {
      name: 'AMK Microfinance',
      kind: 'Microfinance, 150+ branches',
      offer: 'Lends for electric motorbikes and three-wheelers, with green funding from Symbiotics (2023).',
      contact: 'Any AMK branch',
      website: 'https://www.amkcambodia.com',
      source: 'https://symbioticsgroup.com/symbiotics-green-loan-amk-cambodia/',
    },
    {
      name: 'CIMB Bank Cambodia',
      kind: 'Bank',
      offer: 'Has an auto loan for hybrid and electric vehicles.',
      contact: 'CIMB branches in Phnom Penh',
      website: 'https://www.cimbbank.com.kh/en/personal/day-to-day-banking/financing/auto-loan/auto-loan-for-ev.html',
      source: 'https://www.cimbbank.com.kh/en/personal/day-to-day-banking/financing/auto-loan/auto-loan-for-ev.html',
    },
    {
      name: 'ACLEDA Bank',
      kind: 'Bank',
      offer: 'Has offered lower-interest loans for electric bikes with a vehicle partner.',
      contact: 'Any ACLEDA branch',
      website: 'https://www.acledabank.com.kh',
      source: 'https://www.phnompenhpost.com/post-weekend/bank-offering-discounted-loans-green-e-bikes',
    },
  ],
}

/** Groups working on EV tuk-tuks who could help, but do not rent or lend to drivers themselves. */
export const SUPPORTERS = [
  {
    name: 'Asian Development Bank',
    kind: 'Development bank',
    offer: 'Exploring help for tuk-tuk drivers to switch to EVs, with the Cambodian government.',
    contact: 'ADB Cambodia office, Phnom Penh',
    source: 'https://southeastasiainfra.com/adb-cambodia-support-electric-tuk-tuk-transition/',
  },
  {
    name: 'Cambodia Microfinance Association',
    kind: 'Industry group',
    offer: 'Recommends EV three-wheeler loans to its member lenders.',
    contact: 'cma-network.org',
    website: 'https://www.cma-network.org',
    source: 'https://www.cma-network.org/publication-downloadFile/359',
  },
]
