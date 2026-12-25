/** Design tokens: green for brand and actions, amber only for warnings. */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class', // light theme only for now; 'media' throws in the web preview
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      // Larger than Tailwind's defaults: drivers read at a glance, and Khmer needs tall lines
      fontSize: {
        xs: ['14px', '22px'],
        sm: ['15px', '24px'],
        base: ['17px', '27px'],
        lg: ['19px', '30px'],
        xl: ['21px', '33px'],
        '2xl': ['24px', '37px'],
        '3xl': ['30px', '44px'],
        '4xl': ['36px', '52px'],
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
