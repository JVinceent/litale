import { lazy, Suspense } from 'react';
import { DEFAULT_SCENERY, isScenery } from '../../constants/sceneries';
import MeadowScenery from './sceneries/MeadowScenery';

/**
 * Full-viewport storybook scenery behind every screen. The family picks it from the
 * TopNav: Meadow (default), Campfire, Blossom Field or Waterfalls.
 *
 * Each scenery draws a day and a night scene. Both stay mounted; the night scene fades
 * over the day one (700ms) when `theme` changes, and the hidden scene's animations are
 * paused. `motionMode` picks how lively it is: 'magic' (every accent) or 'calm' (fewer,
 * slower accents, so nothing competes with the story). Purely decorative, never clickable.
 * Sits at z-0 above the body's background; App puts the UI in a z-10 layer above it.
 * Styles and keyframes: src/index.css, "Ambient scenery". Scenes: ./sceneries/.
 *
 * Props
 *  - scenery: 'meadow' | 'campfire' | 'blossom' | 'waterfall'
 *  - theme: 'day' | 'night' (follows the TopNav Moon/Sun button)
 *  - motionMode: 'magic' | 'calm'
 */

// The meadow ships with the app; the others are large hand-drawn SVGs, so each loads
// only when it is first picked.
const SCENES = {
  meadow: MeadowScenery,
  campfire: lazy(() => import('./sceneries/CampfireScenery')),
  blossom: lazy(() => import('./sceneries/BlossomScenery')),
  waterfall: lazy(() => import('./sceneries/WaterfallScenery')),
};

export default function AmbientScenery({ scenery = DEFAULT_SCENERY, theme = 'day', motionMode = 'magic' }) {
  const active = isScenery(scenery) ? scenery : DEFAULT_SCENERY;
  const Scene = SCENES[active];

  return (
    <div
      aria-hidden="true"
      data-theme={theme === 'night' ? 'night' : 'day'}
      data-motion={motionMode === 'calm' ? 'calm' : 'magic'}
      className={`ambient-scenery scenery-${active} pointer-events-none fixed inset-0 z-0 select-none overflow-hidden`}
    >
      {/* Keyed so switching sceneries swaps the whole layer cleanly. */}
      <Suspense fallback={null}>
        <Scene key={active} />
      </Suspense>
    </div>
  );
}
