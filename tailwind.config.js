/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./App.tsx",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Space Grotesk"', 'sans-serif'],
        mono: ['"Roboto Mono"', 'monospace'],
        serif: ['"Playfair Display"', 'serif'],
        playful: ['"Fredoka"', 'sans-serif'],
        inter: ['"Inter"', 'sans-serif'],
        jakarta: ['"Plus Jakarta Sans"', 'sans-serif'],
        outfit: ['"Outfit"', 'sans-serif'],
      },
      colors: {
        accent: 'rgb(var(--color-accent-rgb) / <alpha-value>)',
        'accent-text': 'rgb(var(--color-accent-text-rgb) / <alpha-value>)',
        'theme-bg': 'rgb(var(--color-bg-rgb) / <alpha-value>)',
        'theme-card': 'rgb(var(--color-card-bg-rgb) / <alpha-value>)',
        'theme-text': 'rgb(var(--color-text-rgb) / <alpha-value>)',
        'theme-border': 'rgb(var(--color-border-rgb) / <alpha-value>)',
        'theme-shadow': 'rgb(var(--color-shadow-rgb) / <alpha-value>)',
        'theme-secondary': 'rgb(var(--color-secondary-rgb) / <alpha-value>)',
        'theme-secondary-text': 'rgb(var(--color-secondary-text-rgb) / <alpha-value>)',
        retro: {
          cream: '#fdf6e3',
          yellow: '#fbbf24',
          orange: '#f59e0b',
          rose: '#fb7185',
          indigo: '#6366f1',
          black: '#1a1a1a'
        }
      }
    }
  },
  plugins: [],
}
