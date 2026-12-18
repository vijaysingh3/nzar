/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        nz: {
          bg: '#0B0F14',            // background primary
          panel: '#121821',         // card / panel surface
          elevated: '#1A222E',     // inputs, chips, modals
          nav: '#0F151E',          // bottom nav surface
          border: '#1F2937',       // universal border
          up: '#00C875',           // bullish / call / TP / active
          down: '#FF3B5C',         // bearish / put / SL / loss
          gold: '#F5B700',         // demo badge / gold accent
          textPrimary: '#F3F4F6',
          textSecondary: '#9CA3AF',
          textMuted: '#6B7280',
        },
      },
      fontFamily: {
        sans: [
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};
