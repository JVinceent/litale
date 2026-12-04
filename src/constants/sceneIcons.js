import { Fish, Hammer, ImageIcon, Sailboat, Sunset } from 'lucide-react';
import { SceneHandIcon, SceneLeafIcon, SceneSmileIcon, SceneSunIcon } from '../components/icons';

// Simple glyph per scene, used for previews until real illustrations exist.
const SCENE_ICONS = {
  sun: SceneSunIcon,
  leaves: SceneLeafIcon,
  share: SceneHandIcon,
  laugh: SceneSmileIcon,
  build: Hammer,
  sail: Sailboat,
  fish: Fish,
  harbor: Sunset,
};

export const getSceneIcon = (sceneId) => SCENE_ICONS[sceneId] ?? ImageIcon;
