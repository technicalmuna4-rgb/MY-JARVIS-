import type { Config } from 'tailwindcss'

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'jarvis-pink': '#ff2d78',
        'jarvis-red': '#ff3b5c',
      },
      opacity: {
        12: '0.12',
        15: '0.15',
      },
      boxShadow: {
        card: '0 12px 32px rgba(0, 0, 0, 0.35)',
        glow: '0 0 24px rgba(255, 45, 120, 0.35)',
      },
      backgroundImage: {
        'jarvis-radial': 'radial-gradient(ellipse at center, rgba(255, 45, 120, 0.18), transparent 70%)',
      },
      keyframes: {
        floaty: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        pulseGlow: {
          '0%, 100%': { opacity: '0.4', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.04)' },
        },
      },
      animation: {
        floaty: 'floaty 6s ease-in-out infinite',
        pulseGlow: 'pulseGlow 2s ease-in-out infinite',
      },
    },
  },
} satisfies Config
