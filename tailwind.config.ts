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
      boxShadow: {
        'keep-card': '0 1px 2px 0 rgba(60,64,67,0.3), 0 1px 3px 1px rgba(60,64,67,0.15)',
        'keep-elevated': '0 1px 3px 0 rgba(60,64,67,0.3), 0 4px 8px 3px rgba(60,64,67,0.15)',
        'keep-fab': '0 3px 5px -1px rgba(0,0,0,0.2), 0 6px 10px 0 rgba(0,0,0,0.14), 0 1px 18px 0 rgba(0,0,0,0.12)',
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
