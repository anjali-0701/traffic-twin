/** Aurora Light — a bright, colourful smart-city command centre on a light background. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // light base surfaces (these token names are reused everywhere)
        obsidian: '#F4F6FF', // page background
        plum: '#FFFFFF',     // cards
        charcoal: '#EEF1FB', // secondary surface
        // vibrant accent family
        violet: { DEFAULT: '#8B5CF6', royal: '#7C3AED' },
        lavender: '#A78BFA',
        blue: '#4F8CFF',
        cyan: '#06B6D4',
        pink: '#EC4899',
        lime: '#84CC16',
        orange: '#FB923C',
        gold: { DEFAULT: '#F59E0B', soft: '#FBBF24' },
        jade: '#14B8A6',
        warm: '#1E2140',    // main text (dark)
        muted: '#6B7191',   // secondary text (grey)
        // traffic status
        smooth: '#10B981',
        moderate: '#F59E0B',
        heavy: '#F97316',
        critical: '#EF4444',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        // soft, colourful shadows for a nice (not flat) look on light backgrounds
        luxe: '0 12px 32px -12px rgba(30, 40, 90, 0.18)',
        glow: '0 10px 28px -10px rgba(139, 92, 246, 0.45)',
        'glow-pink': '0 10px 28px -10px rgba(236, 72, 153, 0.40)',
      },
      backgroundImage: {
        'violet-grad': 'linear-gradient(135deg, #4F8CFF 0%, #8B5CF6 50%, #EC4899 100%)',
        'gold-grad': 'linear-gradient(135deg, #FB923C 0%, #FBBF24 100%)',
        'teal-grad': 'linear-gradient(135deg, #06B6D4 0%, #14B8A6 100%)',
        'pink-grad': 'linear-gradient(135deg, #8B5CF6 0%, #EC4899 100%)',
        'surface-grad': 'linear-gradient(160deg, #FFFFFF 0%, #F7F8FF 100%)',
        'aurora': 'linear-gradient(120deg, #4F8CFF 0%, #8B5CF6 30%, #EC4899 60%, #F59E0B 100%)',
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
