import { CrayonIcon, EraserIcon, FillBucketIcon, HeadphonesIcon, KeyboardIcon, PaletteIcon, PencilIcon } from '../components/icons';

// The four ways a child can join the story in Step 3.
export const ILLUSTRATE_MODES = [
  { id: 'listen', label: 'Listen', icon: HeadphonesIcon, stageLabel: 'story narration' },
  { id: 'color', label: 'Color', icon: PaletteIcon, stageLabel: 'coloring page' },
  { id: 'draw', label: 'Draw', icon: PencilIcon, stageLabel: 'drawing board' },
  { id: 'type', label: 'Type words', icon: KeyboardIcon, stageLabel: 'your words' },
];

export const DEFAULT_ILLUSTRATE_MODE = 'color';

// Tools on the whiteboard tray, per canvas mode.
export const MODE_TOOLS = {
  color: [
    { id: 'fill', label: 'Fill', hint: 'Tap a shape to fill it', icon: FillBucketIcon },
    { id: 'brush', label: 'Crayon', hint: 'Color freely with a crayon', icon: CrayonIcon },
    { id: 'eraser', label: 'Eraser', hint: 'Rub out crayon, or tap a shape to clear its color', icon: EraserIcon },
  ],
  draw: [
    { id: 'brush', label: 'Brush', hint: 'Draw freely', icon: CrayonIcon },
    { id: 'eraser', label: 'Eraser', hint: 'Rub out lines', icon: EraserIcon },
  ],
};

export const DEFAULT_TOOLS = { color: 'fill', draw: 'brush' };

// 18 warm, low-stimulation storybook colours (nothing neon), in 2-column pairs.
export const SWATCHES = [
  // Yellows & oranges
  { name: 'Butter Cream', hex: '#FCE89B' },
  { name: 'Mango Yellow', hex: '#F4C430' },
  { name: 'Tangerine', hex: '#F28C38' },
  { name: 'Sunset Coral', hex: '#E07A5F' },
  // Pinks & purples
  { name: 'Soft Blush', hex: '#F5B7B1' },
  { name: 'Berry Rose', hex: '#D96B8A' },
  { name: 'Soft Lavender', hex: '#9B89B3' },
  { name: 'Plum Grape', hex: '#7B5E8B' },
  // Greens & teals
  { name: 'Sage', hex: '#A3C9A8' },
  { name: 'Mint Sprout', hex: '#7AC77E' },
  { name: 'Forest Leaf', hex: '#2B6E38' },
  { name: 'Teal Pond', hex: '#3D9991' },
  // Blues & earth
  { name: 'Baby Sky', hex: '#8ECAE6' },
  { name: 'River Blue', hex: '#5FA8D3' },
  { name: 'Warm Sand', hex: '#D9B99B' },
  { name: 'Bark Brown', hex: '#8D6E63' },
  // Ink & paper
  { name: 'Charcoal Ink', hex: '#1E2923' },
  { name: 'Cloud White', hex: '#FFFFFF' },
];

export const DEFAULT_COLOR = '#7AC77E';

export const colorName = (hex) =>
  SWATCHES.find((swatch) => swatch.hex.toLowerCase() === hex.toLowerCase())?.name ?? `Custom color ${hex.toUpperCase()}`;

/** Dark or white tick/text that stays readable on top of `hex`. */
export function inkOn(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Pick whichever of charcoal (#1E2923) or white gives more contrast.
  // 0.0699 = relative luminance of #1E2923 + 0.05
  return (luminance + 0.05) / 0.0699 > 1.05 / (luminance + 0.05) ? '#1E2923' : '#FFFFFF';
}

// Brush widths in canvas units (the canvas is 1000 units wide).
export const BRUSH_SIZES = [
  { id: 'sm', label: 'Small', dot: 8, brush: { color: 18, draw: 6 }, eraser: 24 },
  { id: 'md', label: 'Medium', dot: 14, brush: { color: 34, draw: 12 }, eraser: 44 },
  { id: 'lg', label: 'Large', dot: 22, brush: { color: 56, draw: 24 }, eraser: 76 },
];

export const DEFAULT_BRUSH_SIZE = 'md';

export const strokeWidthFor = (mode, tool, sizeId) => {
  const size = BRUSH_SIZES.find((s) => s.id === sizeId) ?? BRUSH_SIZES[1];
  return tool === 'eraser' ? size.eraser : size.brush[mode];
};

// Sentence starters for the "Type words" mode.
export const SENTENCE_STARTERS = ['I see', 'I feel', 'I like'];
