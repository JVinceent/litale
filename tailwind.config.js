// `rgb(var(--x) / <alpha-value>)` keeps opacity modifiers like text-litale-ink/80 working.
const token = (name) => `rgb(var(--litale-${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Poppins', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Litale design tokens. Values live in src/index.css as CSS variables
        // (light in :root, dark in .dark) so every class flips with the theme.
        litale: {
          bg: token('bg'), // app background (pale sage wash)
          card: token('card'), // card surfaces
          border: token('border'), // 1px card borders
          forest: token('forest'), // primary green
          'forest-hover': token('forest-hover'),
          'forest-muted': token('forest-muted'), // eyebrow labels
          'on-forest': token('on-forest'), // text/icons sitting on forest
          mint: token('mint'), // inactive pills, story items, placeholders
          'mint-hover': token('mint-hover'),
          butter: token('butter'), // mic, speech bubble, idea pills, highlights
          'butter-hover': token('butter-hover'),
          ink: token('ink'), // primary text
          sage: token('sage'), // dashed borders
          wash: token('wash'), // soft scene fill
          wood: token('wood'), // bookshelf frame and planks
          'wood-dark': token('wood-dark'),
          'shelf-back': token('shelf-back'),
          line: token('line'), // soft borders (#C8DEC0)
          'mint-line': token('mint-line'),
          'mint-ink': token('mint-ink'),
          'upcoming-ink': token('upcoming-ink'),
          disabled: token('disabled'),
          'disabled-line': token('disabled-line'),
          'disabled-ink': token('disabled-ink'),
          cream: token('cream'),
          'cream-line': token('cream-line'),
          'cream-ink': token('cream-ink'),
          stop: token('stop'),
          board: token('board'), // whiteboard surface
          'forest-lip': token('forest-lip'), // tactile button lip
          'stop-lip': token('stop-lip'),
          'card-line': token('card-line'), // grounded card border
          page: token('page'), // storybook parchment
          nook: token('nook'), // Step 4 library surface
          'nook-line': token('nook-line'),
          ledge: token('ledge'), // bookshelf ledges
          'stop-hover': token('stop-hover'),
        },
      },
      keyframes: {
        // Slow, gentle bar breathing — no flashing, no sudden jumps.
        breathe: {
          '0%, 100%': { transform: 'scaleY(0.45)' },
          '50%': { transform: 'scaleY(1)' },
        },
        // Screen-to-screen: a soft fade with a tiny lift.
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'none' },
        },
        // Step 4 page turns: a gentle crossfade, content stays anchored in place.
        'page-fade-out': { '0%': { opacity: '1' }, '100%': { opacity: '0' } },
        'page-fade-in': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        // Pagong's gentle bob.
        float: { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
        // A book picked from the shelf settles into place.
        'book-in': { '0%': { opacity: '0', transform: 'scale(0.98)' }, '100%': { opacity: '1', transform: 'scale(1)' } },
      },
      animation: {
        breathe: 'breathe 1.8s ease-in-out infinite',
        'fade-in': 'fade-in 0.35s ease-out both',
        'page-fade-out': 'page-fade-out 0.2s ease-in-out both',
        'page-fade-in': 'page-fade-in 0.2s ease-in-out both',
        float: 'float 3.2s ease-in-out infinite',
        'book-in': 'book-in 0.3s ease-out both',
      },
    },
  },
  plugins: [],
};
