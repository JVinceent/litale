import { useEffect, useState } from 'react';
import { DEFAULT_SCENERY, isScenery } from '../constants/sceneries';

const STORAGE_KEY = 'litale-scenery';

function readSaved() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return isScenery(saved) ? saved : DEFAULT_SCENERY;
  } catch {
    return DEFAULT_SCENERY;
  }
}

/**
 * Which ambient background is behind the app ('meadow' | 'campfire' | 'blossom' | 'waterfall').
 * Remembered in localStorage so the family's choice survives a reload; an unknown or
 * missing value falls back to the meadow.
 */
export function useScenery() {
  const [scenery, setScenery] = useState(readSaved);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, scenery);
    } catch {
      // private mode / blocked storage: the choice still works for this visit
    }
  }, [scenery]);

  return { scenery, setScenery };
}
