/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#d9e6ff',
          200: '#bcd3ff',
          300: '#8eb4ff',
          400: '#5a8bff',
          500: '#3565ff',
          600: '#1f47f5',
          700: '#1a37dc',
          800: '#1c32b2',
          900: '#1d318c',
        },
        agro: {
          50: '#f1faf1',
          100: '#dff3df',
          200: '#bde7bf',
          300: '#8fd494',
          400: '#5cbb64',
          500: '#36a142',
          600: '#258332',
          700: '#1f682a',
          800: '#1c5326',
          900: '#184421',
        },
        earth: {
          50: '#faf6f1',
          100: '#f1e8d9',
          200: '#e3cfae',
          300: '#d2b07e',
          400: '#bf9156',
          500: '#a87740',
          600: '#8b5e34',
          700: '#6f4a2c',
          800: '#5a3d26',
          900: '#4a3320',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 40px -10px rgba(31, 71, 245, 0.25)',
        leaf: '0 10px 40px -12px rgba(37, 131, 50, 0.35)',
      },
    },
  },
  plugins: [],
}
