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
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 40px -10px rgba(31, 71, 245, 0.25)',
      },
    },
  },
  plugins: [],
}
