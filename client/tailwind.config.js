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
        // kept subtle on purpose - no big neon glow
        luxe: '0 1px 3px rgba(0,0,0,0.35)',
        glow: '0 1px 3px rgba(0,0,0,0.35)',
        'glow-pink': '0 1px 3px rgba(0,0,0,0.35)',
      },
      backgroundImage: {
        // flat solid colours (no gradients) so the UI looks hand-made, not glossy
        'violet-grad': 'linear-gradient(#8B5CF6, #8B5CF6)',
        'gold-grad': 'linear-gradient(#FBBF24, #FBBF24)',
        'teal-grad': 'linear-gradient(#2DD4BF, #2DD4BF)',
        'pink-grad': 'linear-gradient(#F472B6, #F472B6)',
        'surface-grad': 'linear-gradient(#1A1636, #1A1636)',
        'aurora': 'linear-gradient(#8B5CF6, #8B5CF6)',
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
