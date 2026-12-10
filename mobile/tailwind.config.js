/** Design tokens, shared with the EV Hub demo (ev-hub-demo/hub.css): bright Grab-style green, amber only for warnings and rewards. */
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
        primary: { DEFAULT: '#008F45', soft: '#E6F7ED' },
        reward: { DEFAULT: '#B7791F', soft: '#FFF4D6' },
        ink: '#1C1C1C',
        danger: '#C0392B',
        uc: '#155EEF',
        badge: '#E8702A',
        forest: '#00A64A',
        muted: '#5E6670',
        surface: '#F6F7F8',
        line: '#E8EAED',
      },
    },
  },
}
