// The four stages of turning a family story into a book.
export const STEPS = [
  { id: 'record', label: 'Record', number: 1 },
  { id: 'review', label: 'Review', number: 2 },
  { id: 'illustrate', label: 'Illustrate', number: 3 },
  { id: 'read', label: 'Read', number: 4 },
];

// The landing page sits in front of the four steps.
export const HOME = 'home';

export const DEFAULT_STEP = HOME;

export const getStep = (id) => STEPS.find((step) => step.id === id) ?? STEPS[0];
