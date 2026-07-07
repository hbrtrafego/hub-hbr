import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // ── Dark theme surfaces (derived from logo #1e1e1e) ──────────────────
        canvas:   'var(--canvas)',
        card:     'var(--card)',
        elevated: 'var(--elevated)',
        overlay:  'var(--overlay)',

        // ── Text (derived from logo #dfdfdf off-white) ───────────────────────
        // NOTE: 'base' would conflict with Tailwind's text-base font-size utility → use 'ink'
        ink:    'var(--ink)',
        dim:    'var(--text-dim)',
        faint:  'var(--text-faint)',

        // ── Borders ───────────────────────────────────────────────────────────
        edge:         'var(--edge)',
        'edge-strong':'var(--edge-strong)',

        // ── Accent blue (brighter for dark bg) ───────────────────────────────
        accent: {
          DEFAULT: 'var(--accent)',
          hover:   'var(--accent-hover)',
          dim:     'var(--accent-dim)',
        },

        // ── Semantic ─────────────────────────────────────────────────────────
        success: '#34d399',
        warning: '#fbbf24',
        danger:  '#f87171',

        // ── Sidebar (unified with dark theme) ────────────────────────────────
        sidebar: {
          DEFAULT: '#0d0d0f',
          hover:   '#1c1c1e',
          active:  '#252528',
          border:  'rgba(255,255,255,0.06)',
        },

        // ── Brand (mapped to accent for dark mode) ───────────────────────────
        brand: {
          50:  'rgba(79,142,247,0.08)',
          100: 'rgba(79,142,247,0.15)',
          500: '#4f8ef7',
          600: '#4f8ef7',
          700: '#6ba3f9',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card:        '0 1px 3px rgba(0,0,0,0.45)',
        'card-hover':'0 4px 20px rgba(0,0,0,0.55)',
        modal:       '0 8px 40px rgba(0,0,0,0.65)',
      },
    },
  },
  plugins: [],
}

export default config
