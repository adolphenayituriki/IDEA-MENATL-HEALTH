/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // IDEA Brand Colors
        navy: {
          50: '#e8ebef',
          100: '#d1d8e0',
          200: '#a3b3c1',
          300: '#758ea3',
          400: '#476985',
          500: '#2e4d6b',
          600: '#1e3a55',
          700: '#162d42',
          800: '#122436',
          900: '#101820', // Dark Navy
          950: '#0a0c10'
        },
        blue: {
          50: '#e8f4fb',
          100: '#d1e9f7',
          200: '#a3d3ef',
          300: '#75bde7',
          400: '#3aa2d9',
          500: '#0d88c7',
          600: '#078ACB', // Bright Blue
          700: '#066e9d',
          800: '#055579',
          900: '#04415c',
          950: '#02202e'
        },
        gold: {
          50: '#fff8ed',
          100: '#fff1db',
          200: '#ffe3b7',
          300: '#ffd080',
          400: '#ffbe40',
          500: '#FFC15B', // Golden Yellow
          600: '#e6a33f',
          700: '#cc8233',
          800: '#b36529',
          900: '#994d20',
          950: '#4d2610'
        },
        green: {
          50: '#f4fdf1',
          100: '#e9fae3',
          200: '#d3f5c7',
          300: '#B9E8A5', // Soft Green
          400: '#96db7d',
          500: '#75cc55',
          600: '#5ab83d',
          700: '#459231',
          800: '#357028',
          900: '#2b5822',
          950: '#152c11'
        },
        // Softened crisis/berry — replaces default saturated rose (#E11D48)
        rose: {
          50: '#faf1f0',
          100: '#f5e1de',
          200: '#eac2bc',
          300: '#d99a92',
          400: '#be6a62',
          500: '#a84a44',
          600: '#96413d',
          700: '#7f3532',
          800: '#6b2d2b',
          900: '#592624',
          950: '#311514'
        },
        // Semantic colors using brand palette
        ink: '#101820',
        cream: '#ffffff',
        dusk: '#476985',
        sage: {
          50: '#e8f4fb',
          100: '#d1e9f7',
          200: '#a3d3ef',
          300: '#75bde7',
          400: '#3aa2d9',
          500: '#0d88c7',
          600: '#078ACB',
          700: '#066e9d',
          800: '#055579',
          900: '#04415c'
        },
        clay: {
          50: '#fff8ed',
          100: '#fff1db',
          200: '#ffe3b7',
          300: '#ffd080',
          400: '#ffbe40',
          500: '#FFC15B',
          600: '#e6a33f',
          700: '#cc8233',
          800: '#b36529',
          900: '#994d20'
        },
        sand: '#fff8ed'
      },
      // Phones first: the smallest text size is 13px, so captions stay readable.
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.2rem' }]
      },
      fontFamily: {
        sans: ['Quicksand', 'Segoe UI', 'system-ui', 'sans-serif'],
        display: ['Quicksand', 'Segoe UI', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        soft: '0 18px 55px -30px rgba(16, 24, 32, 0.35)',
        card: '0 10px 35px -24px rgba(16, 24, 32, 0.25)',
        'card-hover': '0 20px 50px -20px rgba(16, 24, 32, 0.3)'
      },
      animation: {
        'fade-up': 'fadeUp 500ms ease both',
        float: 'float 7s ease-in-out infinite',
        dot: 'dot 900ms ease-in-out infinite',
        'loading-bar': 'loadingBar 1.1s ease-in-out infinite',
        // Slow, gentle cycle through the three info-card colours (blue -> green -> berry).
        'color-cycle': 'colorCycle 12s ease-in-out infinite'
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' }
        },
        dot: {
          '0%, 100%': { opacity: '0.35', transform: 'translateY(0)' },
          '50%': { opacity: '1', transform: 'translateY(-3px)' }
        },
        // Text colour changes with the background so contrast stays above WCAG AA (4.5:1).
        colorCycle: {
          '0%, 28%, 100%': { backgroundColor: '#066e9d', color: '#ffffff' },
          '33%, 61%': { backgroundColor: '#B9E8A5', color: '#101820' },
          '66%, 94%': { backgroundColor: '#96413d', color: '#ffffff' }
        },
        loadingBar: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(250%)' }
        }
      }
    }
  },
  plugins: []
};