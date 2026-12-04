import stickerMango from '../assets/stickers/sticker-mango.svg';
import stickerTurtle from '../assets/stickers/sticker-turtle.svg';
import stickerSun from '../assets/stickers/sticker-sun.svg';
import stickerBoat from '../assets/stickers/sticker-boat.svg';
import stickerHeart from '../assets/stickers/sticker-heart.svg';
import stickerStar from '../assets/stickers/sticker-star.svg';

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

// Die-cut stickers (src/assets/stickers): full colour with their own white edge.
// The ids are saved on books, so keep them stable when swapping artwork.
export const COVER_STICKERS = [
  { id: 'mango', name: 'Mango', src: stickerMango },
  { id: 'pagong', name: 'Turtle (Pagong)', src: stickerTurtle },
  { id: 'sun', name: 'Sun', src: stickerSun },
  { id: 'boat', name: 'Boat', src: stickerBoat },
  { id: 'heart', name: 'Heart', src: stickerHeart },
  { id: 'star', name: 'Star', src: stickerStar },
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
