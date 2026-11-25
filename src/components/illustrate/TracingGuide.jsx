import { SceneOutlines } from './ColoringStage';

/**
 * Faint dashed copy of the scene's line art, shown under the Draw-mode canvas
 * so kids can trace gentle shapes (motor-skill scaffolding). Decorative only.
 */
export default function TracingGuide({ art }) {
  return (
    <SceneOutlines
      art={art}
      stroke="#94A89A"
      strokeWidth="2"
      strokeDasharray="7 6"
      opacity="0.6"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
