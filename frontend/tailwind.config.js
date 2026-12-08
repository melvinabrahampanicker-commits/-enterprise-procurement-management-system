/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      colors: {
        white: '#DDE3E8', // ICE silver replacing pure white
        navy: {
          50: '#DDE3E8', // Entire UI background is Ice Silver
          100: '#CAD4DC', // Silver border & dividers
          200: '#B5C2CC', // Secondary border
          300: '#8E9FA9', // Muted icons & placeholders
          400: '#677884', // Secondary text
          500: '#4D5D69', // Muted text
          600: '#374550', // Neutral text
          700: '#2D0D28', // Dark aubergine text
          800: '#240920', // Dark deep aubergine
          900: '#3A0F34', // DEEP AUBERGINE (sidebar & headers - replaces navy)
          950: '#190517', // Darkest aubergine overlay backdrop
        },
        brand: {
          50: '#FAF2F8',
          100: '#F2DFEE',
          200: '#E4BFDD',
          300: '#D196C7',
          400: '#8C357E',
          500: '#5C1A53',
          600: '#3A0F34', // DEEP AUBERGINE (replaces primary blue)
          700: '#2A0A26', // Darker aubergine for hover
          800: '#1B0518',
          900: '#10020E',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(58,15,52,0.06), 0 1px 3px rgba(58,15,52,0.08)',
        pop: '0 12px 32px -8px rgba(58,15,52,0.25)',
      },
      keyframes: {
        'fade-in': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: { 'fade-in': 'fade-in 0.25s ease-out' },
    },
  },
  plugins: [],
}
