/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ivory: {
          DEFAULT: '#FAF8F4',
          soft: '#F3EFE6',
          card: '#FFFFFF',
          border: '#E5E0D5',
        },
        navy: {
          DEFAULT: '#132238',
          light: '#1E3352',
          muted: '#52627A',
        },
        sage: {
          DEFAULT: '#5E7A69',
          soft: '#EDF2EE',
          dark: '#3E5547',
        },
        gold: {
          DEFAULT: '#B8924A',
          soft: '#F7F1E4',
          dark: '#8E6D2F',
        },
      },
      fontFamily: {
        serif: ['"Newsreader"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        editorial: '0 1px 2px rgba(19, 34, 56, 0.04), 0 8px 24px -12px rgba(19, 34, 56, 0.06)',
      },
    },
  },
  plugins: [],
};
