import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/features/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        keep: {
          bg: 'var(--keep-bg)',
          surface: 'var(--keep-surface)',
          elevated: 'var(--keep-elevated)',
          hover: 'var(--keep-hover)',
          'nav-active': 'var(--keep-nav-active)',
          search: 'var(--keep-search)',
          'search-focus': 'var(--keep-search-focus)',
          border: 'var(--keep-border)',
          text: 'var(--keep-text)',
          'text-secondary': 'var(--keep-text-secondary)',
          'text-muted': 'var(--keep-text-muted)',
          accent: 'var(--keep-accent)',
          'accent-fg': 'var(--keep-accent-fg)',
        },
      },
      fontFamily: {
        sans: [
          'Roboto',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};

export default config;
