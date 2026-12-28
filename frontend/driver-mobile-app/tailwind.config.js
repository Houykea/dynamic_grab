/** Design tokens: green for brand and actions, amber only for warnings. */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class', // light theme only for now; 'media' throws in the web preview
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      // Between Material (body 14-16) and iOS (body 17). Lines stay at 1.5 or taller because Khmer needs tall lines.
      // Nothing under 13px. To make everything bigger or smaller, change only these lines.
      fontSize: {
        xs: ['13px', '20px'],
        sm: ['14px', '22px'],
        base: ['16px', '25px'],
        lg: ['18px', '28px'],
        xl: ['20px', '30px'],
        '2xl': ['22px', '32px'],
        '3xl': ['26px', '38px'],
        '4xl': ['32px', '44px'],
      },
      colors: {
        primary: { DEFAULT: '#0B7A45', soft: '#E8F3EC' },
        reward: { DEFAULT: '#B7791F', soft: '#FFF4D6' },
        ink: '#17261d',
        danger: '#C0392B',
        badge: '#E8702A',
        forest: '#0B7A45',
        muted: '#66756c',
        surface: '#F5F8F5',
        line: '#DDE5DF',
        uc: '#155EEF', // Charge+, the charging partner
      },
    },
  },
}
