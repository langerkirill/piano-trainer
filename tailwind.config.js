/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#0a0a1a',
          secondary: '#111128',
          card: '#1a1a3e',
        },
        accent: {
          cyan: '#00ffff',
          gold: '#ffd700',
          emerald: '#00ff88',
        },
      },
      fontFamily: {
        game: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
