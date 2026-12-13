import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fef3c7',
          100: '#fde68a',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
        },
        surface: {
          DEFAULT: '#121620',
          elevated: '#181e2c',
          muted: '#090b10',
          border: '#232a3b',
        },
        ink: {
          DEFAULT: '#f8fafc',
          muted: '#94a3b8',
        },
      },
    },
  },
  plugins: [],
};

export default config;
