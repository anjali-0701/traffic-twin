/** Obsidian Luxe design system — dark violet + champagne gold smart-city command centre. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#111016',
        plum: '#1D1823',
        charcoal: '#28202E',
        violet: { DEFAULT: '#7546A6', royal: '#7546A6' },
        lavender: '#A78BFA',
        gold: { DEFAULT: '#D1A45B', soft: '#E5C58B' },
        jade: '#49C9B0',
        warm: '#F4F0F5',
        muted: '#A8A0AE',
        // traffic status
        smooth: '#49C9B0',
        moderate: '#E5C58B',
        heavy: '#E87C5A',
        critical: '#C8384F',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        luxe: '0 10px 40px -12px rgba(0,0,0,0.6)',
        glow: '0 0 0 1px rgba(167,139,250,0.15), 0 8px 30px -8px rgba(117,70,166,0.35)',
      },
      backgroundImage: {
        'violet-grad': 'linear-gradient(135deg, #7546A6 0%, #A78BFA 100%)',
        'gold-grad': 'linear-gradient(135deg, #D1A45B 0%, #E5C58B 100%)',
        'surface-grad': 'linear-gradient(160deg, #1D1823 0%, #15121B 100%)',
      },
      keyframes: {
        'pulse-soft': { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.55 } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        'pulse-soft': 'pulse-soft 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
