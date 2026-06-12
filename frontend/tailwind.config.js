/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        obsidian: {
          DEFAULT: '#05070c',
          card: '#0b0f19',
          border: '#162235',
          light: '#1f2d44',
        },
        cyber: {
          cyan: '#00f2fe',
          blue: '#0072ff',
          green: '#05ffc4',
          gold: '#ffd700',
          red: '#ff3b30',
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Courier New', 'monospace'],
        sans: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glow-cyan': '0 0 15px rgba(0, 242, 254, 0.25)',
        'glow-green': '0 0 15px rgba(5, 255, 196, 0.25)',
        'glow-red': '0 0 15px rgba(255, 59, 48, 0.25)',
        'glow-gold': '0 0 15px rgba(255, 215, 0, 0.25)',
      },
      keyframes: {
        pulseGlow: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.4' },
        },
        ticker: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        }
      },
      animation: {
        'pulse-glow': 'pulseGlow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'ticker-scroll': 'ticker 40s linear infinite',
      }
    },
  },
  plugins: [],
}
