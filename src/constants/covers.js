import { Heart, Sailboat, Star, Sun, Turtle } from 'lucide-react';
import MangoIcon from '../components/read/MangoIcon';

// Cloth-binding themes a family can pick in "Customize Cover". Every pairing
// keeps the title at WCAG AA contrast or better.
export const COVER_THEMES = [
  { id: 'terracotta', name: 'Warm Terracotta', bg: '#A9512F', text: '#FFFFFF', frame: '#F7E7CE' },
  { id: 'sage', name: 'Forest Sage', bg: '#A3C9A8', text: '#1E2923', frame: '#2B6E38' },
  { id: 'honey', name: 'Sunny Honey', bg: '#F4C430', text: '#1E2923', frame: '#8D6E63' },
  { id: 'sky', name: 'Sky Mist', bg: '#C9E3F0', text: '#1E2923', frame: '#5FA8D3' },
  { id: 'berry', name: 'Berry Rose', bg: '#9E3F63', text: '#FFFFFF', frame: '#F5B7B1' },
];

// Light parchment / pastel defaults for books nobody has customized yet.
const DEFAULT_COVERS = [
  { bg: '#F7E7CE', text: '#1E2923', frame: '#B8A992' }, // warm sand
  { bg: '#E5F1DF', text: '#1E2923', frame: '#88B87E' }, // soft sage
  { bg: '#FCE89B', text: '#1E2923', frame: '#B8A992' }, // soft butter
];

export const COVER_STICKERS = [
  { id: 'mango', name: 'Mango', icon: MangoIcon, color: '#E08A1E' },
  { id: 'pagong', name: 'Turtle (Pagong)', icon: Turtle, color: '#2B6E38' },
  { id: 'sun', name: 'Sun', icon: Sun, color: '#D98E04' },
  { id: 'boat', name: 'Boat', icon: Sailboat, color: '#2F6F9F' },
  { id: 'heart', name: 'Heart', icon: Heart, color: '#C0395F' },
  { id: 'star', name: 'Star', icon: Star, color: '#C58A00' },
];

export const getSticker = (id) => COVER_STICKERS.find((sticker) => sticker.id === id) ?? null;

// Same story → same default colour every time.
const hash = (id) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Colours for a story's cover: its chosen theme, or a stable pastel default. */
export function coverStyleFor(story) {
  const theme = COVER_THEMES.find((t) => t.id === story.cover?.theme);
  return theme ?? DEFAULT_COVERS[hash(story.id) % DEFAULT_COVERS.length];
}

const DEFAULT_BINDING = '#2B6E38';

/** The hardcover frame around the open pages: the chosen theme colour, else forest green. */
export function bindingColorFor(story) {
  return story.cover?.theme ? coverStyleFor(story).bg : DEFAULT_BINDING;
}
