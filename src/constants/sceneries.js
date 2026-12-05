// The ambient backgrounds a family can pick from the TopNav, in menu order.
// Meadow is the default (and the one shown before any choice is saved).
export const SCENERIES = [
  { id: 'meadow', label: 'Meadow' },
  { id: 'campfire', label: 'Campfire' },
  { id: 'blossom', label: 'Blossom Field' },
  { id: 'waterfall', label: 'Waterfalls' },
];

export const DEFAULT_SCENERY = 'meadow';

export const isScenery = (id) => SCENERIES.some((scenery) => scenery.id === id);

export const getScenery = (id) => SCENERIES.find((scenery) => scenery.id === id) ?? SCENERIES[0];
