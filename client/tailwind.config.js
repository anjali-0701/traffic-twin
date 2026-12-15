/** Aurora design system — a vibrant, colourful smart-city command centre on a deep indigo base. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // deep indigo base (less flat-black, more alive)
        obsidian: '#0D0B1F',
        plum: '#1A1636',
        charcoal: '#241E47',
        // vibrant accent family
        violet: { DEFAULT: '#8B5CF6', royal: '#7C3AED' },
        lavender: '#B794FF',
        blue: '#4F8CFF',
        cyan: '#22D3EE',
        pink: '#F472B6',
        lime: '#A3E635',
        orange: '#FB923C',
        gold: { DEFAULT: '#FBBF24', soft: '#FFD27A' },
        jade: '#2DD4BF',
        warm: '#F5F3FF',
        muted: '#A7A3D0',
        // traffic status (bright, high-contrast)
        smooth: '#34D399',
        moderate: '#FBBF24',
        heavy: '#FB923C',
        critical: '#F43F5E',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        luxe: '0 10px 40px -12px rgba(0,0,0,0.6)',
        glow: '0 0 0 1px rgba(139,92,246,0.25), 0 8px 34px -8px rgba(79,140,255,0.45)',
        'glow-pink': '0 0 0 1px rgba(244,114,182,0.25), 0 8px 34px -8px rgba(244,114,182,0.45)',
      },
      backgroundImage: {
        // colourful primary gradient: blue → violet → pink
        'violet-grad': 'linear-gradient(135deg, #4F8CFF 0%, #8B5CF6 48%, #F472B6 100%)',
        'gold-grad': 'linear-gradient(135deg, #FB923C 0%, #FFD27A 100%)',
        'teal-grad': 'linear-gradient(135deg, #22D3EE 0%, #2DD4BF 100%)',
        'pink-grad': 'linear-gradient(135deg, #8B5CF6 0%, #F472B6 100%)',
        'surface-grad': 'linear-gradient(160deg, #1E1A40 0%, #140F2E 100%)',
        'aurora': 'linear-gradient(120deg, #4F8CFF 0%, #8B5CF6 30%, #F472B6 60%, #FBBF24 100%)',
      },
      keyframes: {
        'pulse-soft': { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.55 } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
        'gradient-pan': { '0%,100%': { backgroundPosition: '0% 50%' }, '50%': { backgroundPosition: '100% 50%' } },
        'spin-slow': { '100%': { transform: 'rotate(360deg)' } },
      },
      animation: {
        'pulse-soft': 'pulse-soft 2.4s ease-in-out infinite',
        float: 'float 6s ease-in-out infinite',
        'gradient-pan': 'gradient-pan 8s ease infinite',
        'spin-slow': 'spin-slow 24s linear infinite',
      },
    },
  },
  plugins: [],
};
