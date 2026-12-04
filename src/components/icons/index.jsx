import InlineSvg, { parseSvg } from '../assets/InlineSvg';

// Litale's hand-drawn icon set (src/assets/icons/icon-*.svg). Every icon draws
// with currentColor, so it takes the text colour of whatever it sits in.
const files = import.meta.glob('../../assets/icons/icon-*.svg', { query: '?raw', import: 'default', eager: true });

const icons = Object.fromEntries(
  Object.entries(files).map(([path, raw]) => [path.match(/icon-([\w-]+)\.svg$/)[1], parseSvg(raw)]),
);

/**
 * Same props as a lucide-react icon (className, strokeWidth, style, aria-*),
 * so it drops in wherever a lucide icon was used, including `icon={...}` props.
 */
function makeIcon(name) {
  const svg = icons[name];
  if (!svg) throw new Error(`Missing icon: src/assets/icons/icon-${name}.svg`);
  function LitaleIcon({ strokeWidth, ...rest }) {
    return <InlineSvg svg={svg} {...(strokeWidth != null && { strokeWidth })} {...rest} />;
  }
  LitaleIcon.displayName = `LitaleIcon(${name})`;
  return LitaleIcon;
}

export const ArrowLeftIcon = makeIcon('arrow-left');
export const ArrowRightIcon = makeIcon('arrow-right');
export const BookIcon = makeIcon('book');
export const CheckIcon = makeIcon('check');
export const ClearIcon = makeIcon('clear');
export const CloseIcon = makeIcon('close');
export const CrayonIcon = makeIcon('crayon');
export const EraserIcon = makeIcon('eraser');
export const FillBucketIcon = makeIcon('fill-bucket');
export const GlobeIcon = makeIcon('globe');
export const HeadphonesIcon = makeIcon('headphones');
export const IdeaFoodIcon = makeIcon('idea-food');
export const IdeaGameIcon = makeIcon('idea-game');
export const IdeaLegendIcon = makeIcon('idea-legend');
export const KeyboardIcon = makeIcon('keyboard');
export const MicIcon = makeIcon('mic');
export const PaletteIcon = makeIcon('palette');
export const PauseIcon = makeIcon('pause');
export const PencilIcon = makeIcon('pencil');
export const PlayIcon = makeIcon('play');
export const PlusIcon = makeIcon('plus');
export const RestartIcon = makeIcon('restart');
export const SaveIcon = makeIcon('save');
export const SceneHandIcon = makeIcon('scene-hand');
export const SceneLeafIcon = makeIcon('scene-leaf');
export const SceneSmileIcon = makeIcon('scene-smile');
export const SceneSunIcon = makeIcon('scene-sun');
export const SparkleIcon = makeIcon('sparkle');
export const TreeIcon = makeIcon('tree');
export const UndoIcon = makeIcon('undo');
export const WandIcon = makeIcon('wand');
