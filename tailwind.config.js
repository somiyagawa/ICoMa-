/** @type {import('tailwindcss').Config} */
// Build-time Tailwind (replaces the cdn.tailwindcss.com runtime, which re-generated CSS
// on every DOM mutation — a measurable cost on large results, and not meant for production).
export default {
  content: ['./index.html', './App.tsx', './index.tsx', './components/**/*.{ts,tsx}', './services/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"EB Garamond"', 'serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
        // Coptic, Chinese, Syriac, Devanagari
        coptic: ['"Noto Sans Coptic"', '"Noto Sans SC"', '"Noto Sans Syriac"', '"Noto Sans Devanagari"', '"EB Garamond"', 'serif'],
        sans: ['Inter', 'sans-serif'],
      },
      colors: {
        academic: {
          red: '#c9302c',
          blue: '#2c3e50',
          lightBlue: '#34495e',
          gold: '#7d6549',
          cream: '#fdfcfa',
          paper: '#f8f9fa',
        },
      },
    },
  },
  plugins: [],
};
