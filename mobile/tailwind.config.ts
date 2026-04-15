import type { Config } from 'tailwindcss';

export default {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#4F46E5',
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#4F46E5',
          700: '#004a9e',
          800: '#003d85',
          900: '#00306c',
        },
        accent: {
          DEFAULT: '#ffd700',
          50: '#fffde7',
          100: '#fff9c4',
          200: '#fff59d',
          300: '#fff176',
          400: '#ffee58',
          500: '#ffd700',
          600: '#ffc400',
          700: '#ffab00',
          800: '#ff8f00',
          900: '#ff6f00',
        },
      },
      fontFamily: {
        sans: ['System'],
      },
    },
  },
  plugins: [],
} satisfies Config;
